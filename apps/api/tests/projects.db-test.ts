// DEL-10: clients, projects and the steps of a project, through the API and the database.
import { clients, delivery, people, staffing, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";
import { startWork, type Work } from "./support/work";

let product: Product;
let owner: Visitor;
let work: Work;
let member: Awaited<ReturnType<Product["join"]>>;
beforeAll(async () => {
  product = await startProduct({ isCrowded: true });
  owner = await product.owner("owner@example.com");
  member = await product.join(owner, "member@example.com", ["member"]);
  work = startWork(owner);
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

const read = async (publicId: string, visitor = owner) =>
  visitor.query(delivery.project, { publicId });

describe("DOM-003 §2 clients", () => {
  it("keeps each code once in a company, in capitals", async () => {
    await work.client({ code: "acme" });
    await refuses(work.client({ code: "ACME" }), "CODE_IN_USE");
    const { items } = await owner.query(clients.clients, { sort: "code" });
    expect(items.map(({ code }) => code)).toContain("ACME");
    const other = await product.owner("other-owner@example.com", "Other Company");
    await startWork(other).client({ code: "ACME" });
  });

  it("refuses a code that ends like the number of a task", async () => {
    for (const code of ["ACME-1", "ACME-D2", "1ACME", "AC ME", ""]) {
      await refuses(work.client({ code }), "VALIDATION_FAILED");
    }
  });

  it("cannot be archived while a project is open, and then has no new projects", async () => {
    const { clientId, publicId } = await work.client();
    const project = await work.project({ clientId });
    const archive = () => owner.command(clients.archiveClient, { clientId, version: 1 });
    await refuses(archive(), "CLIENT_HAS_OPEN_PROJECTS", { openProjects: 1 });
    await owner.command(delivery.cancelProject, {
      projectId: project.projectId,
      version: 1,
      reason: "Lost",
    });
    await archive();
    expect(await owner.query(clients.client, { publicId })).toMatchObject({
      status: "archived",
      openProjects: 0,
      version: 2,
    });
    await refuses(work.project({ clientId }), "WRONG_STATUS", { status: "archived" });
    await owner.command(clients.restoreClient, { clientId, version: 2 });
    await work.project({ clientId });
  });

  it("answers an edit of an old version with what is there now", async () => {
    const { clientId } = await work.client({ name: "First Name" });
    await owner.command(clients.updateClient, { clientId, version: 1, name: "Second" });
    const refused = await refuses(
      owner.command(clients.updateClient, { clientId, version: 1, name: "Third" }),
      "VERSION_CONFLICT",
    );
    expect(refused.details).toMatchObject({ current: { name: "Second", version: 2 } });
  });

  it("are not for a Member", async () => {
    await refuses(member.visitor.query(clients.clients, {}), "FORBIDDEN");
  });
});

describe("DOM-003 §3 projects", () => {
  it("DOM-003-S1 a tentative project says how likely it is", async () => {
    await refuses(
      work.project({ status: "tentative", probability: undefined }),
      "PROBABILITY_REQUIRED",
    );
    const { publicId } = await work.project({ status: "tentative", probability: 0 });
    expect((await read(publicId)).probability).toBe(0);
  });

  it("I-PRJ-1 only a tentative project has a probability that counts", async () => {
    const { projectId, publicId } = await work.project({ probability: 60 });
    await owner.command(delivery.updateProject, {
      projectId,
      version: 1,
      probability: 70,
    });
    await owner.command(delivery.confirmProject, { projectId, version: 2 });
    expect(await read(publicId)).toMatchObject({
      status: "confirmed",
      probability: null,
    });
    await refuses(
      owner.command(delivery.updateProject, { projectId, version: 3, probability: 50 }),
      "WRONG_STATUS",
      { status: "confirmed" },
    );
    const write = (values: string) =>
      product.database.query(
        "admin",
        `update delivery.project set ${values} where id = $1`,
        [projectId],
      );
    await expect(write("probability = 50")).rejects.toThrow(/project_probability/);
    await expect(write("status = 'tentative', probability = null")).rejects.toThrow(
      /null value/,
    );
  });

  it("DOM-003-S4 I-PRJ-2 an internal project has no client and is not billed", async () => {
    const { clientId } = await work.client();
    const { projectId, publicId } = await work.project({
      type: "internal",
      clientId: null,
      billingModel: undefined,
    });
    expect(await read(publicId)).toMatchObject({
      type: "internal",
      client: null,
      billingModel: "non_billable",
      defaultBillable: false,
    });
    await refuses(work.project({ type: "internal", clientId }), "VALIDATION_FAILED");
    for (const change of [{ clientId }, { billingModel: "fixed_fee" as const }]) {
      await refuses(
        owner.command(delivery.updateProject, { projectId, version: 1, ...change }),
        "VALIDATION_FAILED",
      );
    }
    await expect(
      product.database.query(
        "admin",
        "update delivery.project set client_id = $1 where id = $2",
        [clientId, projectId],
      ),
    ).rejects.toThrow(/project_client/);
  });

  it("takes its time zone and currency from the client, and its entity from the company", async () => {
    const { clientId } = await work.client({
      currency: "USD",
      timeZone: "America/New_York",
    });
    const { publicId } = await work.project({ clientId });
    expect(await read(publicId)).toMatchObject({
      currency: "USD",
      timeZone: "America/New_York",
      projectManager: { fullName: "Test Person" },
    });
    const internal = await work.project({
      type: "internal",
      clientId: null,
      billingModel: undefined,
    });
    expect(await read(internal.publicId)).toMatchObject({
      currency: "GBP",
      timeZone: "Europe/London",
    });
    const [entity] = await product.database.query<{ ok: boolean }>(
      "admin",
      `select bool_and(entity.is_default) as ok from delivery.project
       join tenancy.legal_entity as entity on entity.id = contracting_entity_id`,
    );
    expect(entity?.ok).toBe(true);
  });

  it("DOM-003-S3 I-PRJ-3 a shorter project lists what is outside, and changes none", async () => {
    const { projectId, publicId } = await work.project({
      startDate: "2027-02-01",
      endDate: "2027-03-31",
      status: "confirmed",
    });
    const person = await work.person();
    const inside = await work.allocation(projectId, person.personId, {
      startDate: "2027-02-01",
      endDate: "2027-02-26",
    });
    const beyond = await work.allocation(projectId, person.personId, {
      startDate: "2027-03-01",
      endDate: "2027-03-31",
    });
    const before = await owner.query(staffing.projectStaffing, { publicId });
    const { result } = await owner.command(delivery.updateProject, {
      projectId,
      version: 1,
      endDate: "2027-03-17",
    });
    expect(result.outside).toEqual([
      {
        kind: "allocation",
        id: beyond,
        label: person.fullName,
        startDate: "2027-03-01",
        endDate: "2027-03-31",
      },
    ]);
    expect(await owner.query(staffing.projectStaffing, { publicId })).toEqual(before);
    expect(before.allocations.map(({ id }) => id).sort()).toEqual(
      [inside, beyond].sort(),
    );
  });

  it("DOM-003-S5 an edit of an old version is refused with the project of now", async () => {
    const { projectId } = await work.project({ name: "First Name" });
    const rename = (name: string) =>
      owner.command(delivery.updateProject, { projectId, version: 1, name });
    await rename("Second");
    const refused = await refuses(rename("Third"), "VERSION_CONFLICT");
    expect(refused.status).toBe(409);
    expect(refused.details).toMatchObject({ current: { name: "Second", version: 2 } });
  });

  it("refuses dates in the wrong order, whichever of them changes", async () => {
    const dates = { startDate: "2027-02-01", endDate: "2027-01-31" };
    await refuses(work.project(dates), "VALIDATION_FAILED");
    const { projectId } = await work.project();
    await refuses(
      owner.command(delivery.updateProject, {
        projectId,
        version: 1,
        endDate: "2026-01-01",
      }),
      "VALIDATION_FAILED",
    );
  });

  it("lists by client, by status and open ones apart from closed ones", async () => {
    const { clientId } = await work.client();
    const names = ["Beta", "Alpha", "Gamma"];
    const made = [];
    for (const name of names) made.push(await work.project({ clientId, name }));
    await owner.command(delivery.cancelProject, {
      projectId: made[2]?.projectId ?? "",
      version: 1,
      reason: "Lost",
    });
    const list = async (filter: object) => {
      const { items } = await owner.query(delivery.projects, { clientId, ...filter });
      return items.map(({ name }) => name);
    };
    expect(await list({})).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(await list({ sort: "-name" })).toEqual(["Gamma", "Beta", "Alpha"]);
    expect(await list({ category: "open" })).toEqual(["Alpha", "Beta"]);
    expect(await list({ category: "closed" })).toEqual(["Gamma"]);
    expect(await list({ status: "cancelled" })).toEqual(["Gamma"]);
    const first = await owner.query(delivery.projects, { clientId, limit: 2 });
    const cursor = first.nextCursor ?? "";
    expect(await list({ limit: 2, cursor })).toEqual(["Gamma"]);
  });
});

describe("DOM-005 §2 the steps of a project", () => {
  it("goes from tentative to completed and back, one step at a time", async () => {
    const { projectId, publicId } = await work.project();
    const reason = "A reason";
    const steps = [
      [delivery.confirmProject, "confirmed", ["start", "cancel"]],
      [delivery.startProject, "active", ["hold", "complete", "cancel"]],
      [delivery.holdProject, "on_hold", ["resume", "complete", "cancel"]],
      [delivery.resumeProject, "active", ["hold", "complete", "cancel"]],
      [delivery.completeProject, "completed", ["reopen"]],
      [delivery.reopenProject, "active", ["hold", "complete", "cancel"]],
      [delivery.cancelProject, "cancelled", []],
    ] as const;
    const take = (step: (typeof steps)[number][0], version: number) =>
      owner.command(
        step as typeof delivery.holdProject,
        {
          projectId,
          version,
          ...(needsReason(step.name) ? { reason } : {}),
        } as never,
      );
    let version = 1;
    for (const [step, status, next] of steps) {
      expect((await take(step, version)).versions).toEqual({ [projectId]: version + 1 });
      version += 1;
      expect(await read(publicId)).toMatchObject({
        status,
        statusReason: needsReason(step.name) ? reason : null,
      });
      for (const [other] of steps) {
        if (next.some((name) => other.name === `delivery.${name}Project`)) continue;
        await refuses(take(other, version), "WRONG_STATUS", { status });
      }
    }
  });
  const needsReason = (name: string) => /hold|cancel|reopen/.test(name);

  it.each([
    ["completed", delivery.completeProject],
    ["cancelled", delivery.cancelProject],
  ] as const)(
    "a %s project ends its allocations today and lists them",
    async (status, close) => {
      const { projectId, publicId } = await work.project({
        startDate: "2026-01-01",
        endDate: "2030-12-31",
        status: "confirmed",
      });
      await owner.command(delivery.startProject, { projectId, version: 1 });
      const person = await work.person();
      const { today } = await read(publicId);
      const inDays = (count: number) =>
        new Date(Date.parse(today) + count * 86_400_000).toISOString().slice(0, 10);
      const running = await work.allocation(projectId, person.personId, {
        startDate: inDays(-30),
        endDate: inDays(300),
      });
      const later = await work.allocation(projectId, person.personId, {
        startDate: inDays(30),
        endDate: inDays(60),
        value: 1000,
      });
      const preview = await owner.query(delivery.projectConsequences, { publicId });
      expect(preview.ending.map(({ id }) => id)).toEqual([running, later]);
      const { result } = await owner.command(
        close as typeof delivery.cancelProject,
        {
          projectId,
          version: 2,
          ...(status === "cancelled" ? { reason: "Lost" } : {}),
        } as never,
      );
      expect(result.ended).toEqual(preview.ending);
      const rows = await product.database.query(
        "admin",
        `select id, end_date::text as end, removed_at is not null as removed
         from staffing.allocation where project_id = $1 order by start_date`,
        [projectId],
      );
      expect(rows).toEqual([
        { id: running, end: today, removed: false },
        { id: later, end: inDays(60), removed: true },
      ]);
    },
  );

  it("needs a reason to pause, cancel or reopen", async () => {
    const { projectId } = await work.project();
    await refuses(
      owner.command(delivery.cancelProject, { projectId, version: 1, reason: " " }),
      "VALIDATION_FAILED",
    );
  });
});

describe("DOM-009 §3 who sees a project", () => {
  it("DOM-009-A3 a Member sees a project from the day they are on it, until they leave", async () => {
    const { projectId, publicId } = await work.project();
    const { visitor, personId } = member;
    const seen = async () => {
      const { items } = await visitor.query(delivery.projects, {});
      return items.map(({ id }) => id);
    };
    expect(await seen()).not.toContain(projectId);
    const missing = await refuses(read(publicId, visitor), "NOT_FOUND");
    expect(missing.status).toBe(404);
    const unknown = await refuses(read("0".repeat(17), visitor), "NOT_FOUND");
    expect(missing.message).toBe(unknown.message);

    await owner.command(delivery.addProjectMember, { projectId, personId });
    expect(await seen()).toContain(projectId);
    await owner.command(delivery.removeProjectMember, { projectId, personId });
    expect(await seen()).not.toContain(projectId);
    await refuses(
      owner.command(delivery.removeProjectMember, { projectId, personId }),
      "NOT_FOUND",
    );
  });

  it("an allocation makes a person a member, and so does managing the project", async () => {
    const { projectId, publicId } = await work.project();
    await owner.command(people.createWorkingPattern, {
      workingPatternId: newUuid(),
      personId: member.personId,
      effectiveFrom: "2026-01-01",
      timeZone: "Europe/London",
      minutes: [480, 480, 480, 480, 480, 0, 0],
    });
    await work.allocation(projectId, member.personId, { value: 1000 });
    expect((await read(publicId, member.visitor)).members).toHaveLength(1);
    const managed = await work.project({ projectManagerId: member.personId });
    await read(managed.publicId, member.visitor);
  });

  it("GOV-006 D-081 a Member sees colleagues on it by name only, and its client too", async () => {
    const { clientId } = await work.client({ name: "Named Client" });
    const { projectId, publicId } = await work.project({ clientId });
    const colleague = await work.person();
    for (const personId of [member.personId, colleague.personId]) {
      await owner.command(delivery.addProjectMember, { projectId, personId });
    }
    const answer = await read(publicId, member.visitor);
    expect(answer.client).toEqual({ name: "Named Client" });
    expect(answer.projectManager).toEqual({ fullName: "Test Person" });
    expect(answer.members).toContainEqual({ fullName: colleague.fullName });
    // Their own entry has the ids, for the link to their own page.
    expect(answer.members.filter(({ id }) => id)).toEqual([
      expect.objectContaining({ id: member.personId }),
    ]);
    const raw = await member.visitor.responses.at(-1)?.text();
    expect(raw).not.toContain(colleague.personId);
    expect(raw).not.toContain(clientId);
    await refuses(member.visitor.query(delivery.projects, { clientId }), "FORBIDDEN");
  });

  it("a Member changes neither a project nor its steps", async () => {
    const { projectId, publicId } = await work.project();
    await owner.command(delivery.addProjectMember, {
      projectId,
      personId: member.personId,
    });
    const { visitor } = member;
    await refuses(startWork(visitor).project({ clientId: newUuid() }), "FORBIDDEN");
    await refuses(
      visitor.command(delivery.updateProject, { projectId, version: 1, name: "Mine" }),
      "FORBIDDEN",
    );
    await refuses(
      visitor.command(delivery.confirmProject, { projectId, version: 1 }),
      "FORBIDDEN",
    );
    await refuses(visitor.query(delivery.projectConsequences, { publicId }), "FORBIDDEN");
  });

  it("nobody who has left can be given a project", async () => {
    const { personId } = await work.person();
    await owner.command(tenancy.deactivatePerson, { personId, endDate: "2026-01-31" });
    await product.database.query(
      "admin",
      "update tenancy.person set status = 'inactive' where id = $1",
      [personId],
    );
    await refuses(work.project({ projectManagerId: personId }), "WRONG_STATUS");
  });
});
