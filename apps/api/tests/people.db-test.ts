import { people, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { directory, startProduct, type Product, type Visitor } from "./support/product";

let product: Product;
beforeAll(async () => {
  product = await startProduct();
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

let addresses = 0;
const newEmail = () => `member-${(addresses += 1)}@example.com`;
const me = (visitor: Visitor) => visitor.query(tenancy.me, {});
const list = (visitor: Visitor) => visitor.query(tenancy.members, {});
const sql = <Row extends Record<string, unknown>>(text: string, ...values: unknown[]) =>
  product.database.query<Row>("admin", text, values);

describe("PLT-162 people", () => {
  it("keeps people who never sign in, with one address each", async () => {
    const owner = await product.owner(newEmail());
    const personId = newUuid();
    const workEmail = newEmail();
    await owner.command(tenancy.createPerson, {
      personId,
      fullName: "Casey Contractor",
      workEmail,
      employmentType: "contractor",
      startDate: "2026-01-05",
    });
    const items = await directory(owner);
    const row = items.find(({ id }) => id === personId);
    expect(row).toMatchObject({ employmentType: "contractor", startDate: "2026-01-05" });
    expect(
      await owner.query(people.person, { publicId: row?.publicId ?? "" }),
    ).toMatchObject({ id: personId, fullName: "Casey Contractor", workEmail });
    await refuses(
      owner.command(tenancy.createPerson, {
        personId: newUuid(),
        fullName: "Y",
        workEmail,
      }),
      "WORK_EMAIL_IN_USE",
    );
    await refuses(
      owner.command(tenancy.updatePerson, { personId: newUuid(), fullName: "Y" }),
      "NOT_FOUND",
    );
    expect((await list(owner)).items).toHaveLength(1);
  });

  it("DOM-009 §4 a Member opens and changes only their own record, and only the name", async () => {
    const owner = await product.owner(newEmail());
    const ownerPerson = (await me(owner)).active;
    const { visitor, personId } = await product.join(owner, newEmail(), ["member"]);
    const own = await visitor.query(people.person, {
      publicId: (await me(visitor)).active?.personPublicId ?? "",
    });
    expect(own.id).toBe(personId);
    await refuses(
      visitor.query(people.person, { publicId: ownerPerson?.personPublicId ?? "" }),
      "NOT_FOUND",
    );
    await visitor.command(tenancy.updatePerson, { personId, fullName: "New Name" });
    await refuses(
      visitor.command(tenancy.updatePerson, { personId, workEmail: newEmail() }),
      "FORBIDDEN",
    );
    await refuses(
      visitor.command(tenancy.updatePerson, {
        personId: ownerPerson?.personId ?? "",
        fullName: "Changed",
      }),
      "NOT_FOUND",
    );
    await refuses(
      visitor.command(tenancy.createPerson, { personId: newUuid(), fullName: "Y" }),
      "FORBIDDEN",
    );
  });

  it("ends access after the last day, now or later", async () => {
    const owner = await product.owner(newEmail());
    const left = await product.join(owner, newEmail(), ["member"]);
    const leaving = await product.join(owner, newEmail(), ["member"]);
    const end = (personId: string, endDate: string) =>
      owner.command(tenancy.deactivatePerson, { personId, endDate });
    await end(left.personId, "2020-01-01");
    await refuses(left.visitor.query(tenancy.organization, {}), "ACCESS_ENDED");

    await end(leaving.personId, "2998-06-30");
    await end(leaving.personId, "2999-07-31");
    await product.settled();
    await leaving.visitor.query(tenancy.organization, {});
    const jobs = await sql<{ id: string; run_at: Date }>(
      "select id, run_at from jobs.job where aggregate_id = $1 order by run_at",
      leaving.personId,
    );
    // Midnight in London in summer time, the organization's own zone.
    expect(jobs.map(({ run_at }) => run_at.toISOString())).toEqual([
      "2998-06-30T23:00:00.000Z",
      "2999-07-31T23:00:00.000Z",
    ]);
    const runNow = async (index: number) => {
      await sql("update jobs.job set run_at = now() where id = $1", jobs[index]?.id);
      await product.dependencies.drainJobs();
    };
    await runNow(0); // Its date was replaced, so it changes nothing.
    await leaving.visitor.query(tenancy.organization, {});
    await runNow(1);
    await refuses(leaving.visitor.query(tenancy.organization, {}), "ACCESS_ENDED");
    const inactive = await directory(owner, { status: "inactive" });
    expect(inactive.map(({ endDate }) => endDate).sort()).toEqual([
      "2020-01-01",
      "2999-07-31",
    ]);
  });

  describe("a last day and an invitation", () => {
    const endDateOf = async (owner: Visitor, personId: string) =>
      (await directory(owner)).find(({ id }) => id === personId)?.endDate;
    const invite = async (owner: Visitor, email: string) => {
      const { result } = await owner.command(tenancy.inviteMember, {
        email,
        fullName: "Invited Person",
        roles: ["member"],
      });
      await product.settled();
      return result.personId;
    };
    const accept = async (owner: Visitor, visitor: Visitor, email: string) => {
      await visitor.command(tenancy.acceptInvitation, {
        token: product.mailbox.token(email),
      });
      visitor.organizationId = owner.organizationId;
    };

    it("keeps a planned last day when the invitation is accepted, and ends access then", async () => {
      const owner = await product.owner(newEmail());
      const email = newEmail();
      const visitor = await product.signedIn(email);
      const personId = await invite(owner, email);
      await owner.command(tenancy.deactivatePerson, { personId, endDate: "2999-07-31" });
      await accept(owner, visitor, email);
      expect(await endDateOf(owner, personId)).toBe("2999-07-31");
      await visitor.query(tenancy.organization, {});

      await product.settled();
      await sql("update jobs.job set run_at = now() where aggregate_id = $1", personId);
      await product.dependencies.drainJobs();
      await refuses(visitor.query(tenancy.organization, {}), "ACCESS_ENDED");
    });

    it("clears a last day that has passed when a former member is invited again", async () => {
      const owner = await product.owner(newEmail());
      const email = newEmail();
      const { visitor, personId } = await product.join(owner, email, ["member"]);
      await owner.command(tenancy.deactivatePerson, { personId, endDate: "2020-01-01" });
      await refuses(visitor.query(tenancy.organization, {}), "ACCESS_ENDED");
      expect(await invite(owner, email)).toBe(personId);
      await accept(owner, visitor, email);
      expect(await endDateOf(owner, personId)).toBeNull();
      await visitor.query(tenancy.organization, {});
    });

    // The checks and the end of access are the longest here. The limit of ARC-003 §5 holds
    // for them too, which is checked for every request at the end of this file.
    it("I-ID-2 ends the place of an Owner and of a suspended person who is invited", async () => {
      const owner = await product.owner(newEmail());
      const other = await product.join(owner, newEmail(), ["owner"]);
      const email = newEmail();
      const { personId } = await product.join(owner, email, ["member"]);
      await owner.command(tenancy.suspendMember, { personId });
      expect(await invite(owner, email)).toBe(personId);

      const placesOf = (id: string) =>
        sql(
          `select membership.status, version, withdrawn_at is not null as is_withdrawn
           from tenancy.org_membership as membership
           left join tenancy.invitation on invitation.org_id = membership.org_id
             and invitation.person_id = membership.person_id and accepted_at is null
           where membership.person_id = $1`,
          id,
        );
      const end = (id: string, endDate: string) =>
        owner.command(tenancy.deactivatePerson, { personId: id, endDate });
      for (const id of [other.personId, personId]) await end(id, "2999-01-01");
      expect(await placesOf(other.personId)).toEqual([
        { status: "active", version: 1, is_withdrawn: false },
      ]);
      for (const id of [other.personId, personId]) await end(id, "2020-01-01");
      expect(await placesOf(other.personId)).toEqual([
        { status: "removed", version: 2, is_withdrawn: false },
      ]);
      expect(await placesOf(personId)).toEqual([
        { status: "removed", version: 3, is_withdrawn: true },
      ]);
      await refuses(
        end((await me(owner)).active?.personId ?? "", "2020-01-01"),
        "LAST_OWNER",
      );
    });

    it("judges the last day in the time zone of the organization", async () => {
      // These zones are 25 hours apart: yesterday in the first is never over in the second.
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Kiritimati" });
      const endDate = today.format(Date.now() - 24 * 60 * 60 * 1000);
      for (const [reportingTimezone, kept] of [
        ["Pacific/Kiritimati", null],
        ["Pacific/Pago_Pago", endDate],
      ] as const) {
        const owner = await product.owner(newEmail());
        await owner.command(tenancy.updateOrganization, { reportingTimezone });
        const email = newEmail();
        const { visitor, personId } = await product.join(owner, email, ["member"]);
        await owner.command(tenancy.deactivatePerson, { personId, endDate });
        if (kept) await owner.command(tenancy.removeMember, { personId });
        await invite(owner, email);
        await accept(owner, visitor, email);
        expect(await endDateOf(owner, personId)).toBe(kept);
      }
    });
  });

  it("ARC-003 §5 pages through a list without a gap or a repeat, both ways", async () => {
    const owner = await product.owner(newEmail());
    const names = ["Bo", "Al", "Bo", "Cy", "Bo"];
    for (const fullName of names) {
      await owner.command(tenancy.createPerson, { personId: newUuid(), fullName });
    }
    const all = [...names, "Test Person"].sort();
    for (const sort of ["fullName", "-fullName"] as const) {
      const seen: { id: string; fullName: string }[] = [];
      let cursor: string | null | undefined;
      do {
        const page = await owner.query(people.people, {
          limit: 2,
          sort,
          ...(cursor ? { cursor } : {}),
        });
        seen.push(...page.items.filter((item) => "id" in item));
        cursor = page.nextCursor;
      } while (cursor);
      expect(new Set(seen.map(({ id }) => id)).size).toBe(6);
      const expected = sort === "fullName" ? all : [...all].reverse();
      expect(seen.map(({ fullName }) => fullName)).toEqual(expected);
    }
    await refuses(
      owner.query(people.people, { cursor: "nonsense" }),
      "VALIDATION_FAILED",
    );
  });
});
