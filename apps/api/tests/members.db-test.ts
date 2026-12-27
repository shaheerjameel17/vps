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
const personIdOf = async (visitor: Visitor) =>
  (await me(visitor)).active?.personId ?? "none";
const sql = <Row extends Record<string, unknown>>(text: string, ...values: unknown[]) =>
  product.database.query<Row>("admin", text, values);

describe("DOM-002 members", () => {
  it("DOM-002-S1 I-ID-2 keeps the last Owner, whichever way they would go", async () => {
    const owner = await product.owner(newEmail());
    await product.join(owner, newEmail(), ["admin"]);
    const personId = await personIdOf(owner);
    for (const attempt of [
      () => owner.command(tenancy.changeMemberRoles, { personId, roles: ["admin"] }),
      () => owner.command(tenancy.suspendMember, { personId }),
      () => owner.command(tenancy.removeMember, { personId }),
      () => owner.command(tenancy.deactivatePerson, { personId, endDate: "2020-01-01" }),
      () => owner.command(tenancy.deactivatePerson, { personId, endDate: "2999-01-01" }),
    ]) {
      await refuses(attempt(), "LAST_OWNER");
    }
    expect((await me(owner)).active?.roles).toEqual(["owner"]);
  });

  it("LAST_OWNER holds when two Owners are demoted at the same moment", async () => {
    const first = await product.owner(newEmail());
    const second = await product.join(first, newEmail(), ["owner"]);
    const owners = [
      { visitor: first, personId: await personIdOf(first) },
      { visitor: second.visitor, personId: second.personId },
    ] as const;
    const setRoles = (
      visitor: Visitor,
      personId: string,
      roles: ("owner" | "member")[],
    ) => visitor.command(tenancy.changeMemberRoles, { personId, roles });
    for (let round = 0; round < 5; round += 1) {
      const [one, two] = owners;
      const outcomes = await Promise.allSettled([
        setRoles(one.visitor, two.personId, ["member"]),
        setRoles(two.visitor, one.personId, ["member"]),
      ]);
      expect(outcomes.map(({ status }) => status).sort()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      const [row] = await sql<{ owners: number }>(
        `select count(*)::int as owners from tenancy.org_membership
         where org_id = $1 and status = 'active' and 'owner' = any(roles)`,
        first.organizationId,
      );
      expect(row?.owners).toBe(1);
      // The one who stayed makes the other an Owner again, for the next round.
      const [stayed, demoted] =
        outcomes[0].status === "fulfilled" ? [one, two] : [two, one];
      await setRoles(stayed.visitor, demoted.personId, ["owner"]);
    }
  });

  it("LAST_OWNER holds when two Owners step down at the same moment", async () => {
    const first = await product.owner(newEmail());
    const second = await product.join(first, newEmail(), ["owner"]);
    const stepDown = async (visitor: Visitor) =>
      visitor.command(tenancy.changeMemberRoles, {
        personId: await personIdOf(visitor),
        roles: ["member"],
      });
    const outcomes = await Promise.allSettled([
      stepDown(first),
      stepDown(second.visitor),
    ]);
    const refused = outcomes.filter((outcome) => outcome.status === "rejected");
    expect(refused).toHaveLength(1);
    expect(refused[0]?.reason).toMatchObject({ code: "LAST_OWNER" });
  });

  it.each([
    ["removed", tenancy.removeMember],
    ["suspended", tenancy.suspendMember],
  ] as const)(
    "DOM-002-S2 I-ID-4 a %s member is out on the very next request",
    async (_status, definition) => {
      const owner = await product.owner(newEmail());
      const email = newEmail();
      const { visitor, personId } = await product.join(owner, email, ["admin"]);
      await visitor.query(tenancy.members, {});
      await owner.command(definition, { personId });
      const { status } = await refuses(
        visitor.query(tenancy.members, {}),
        "ACCESS_ENDED",
      );
      expect(status).toBe(403);
      await refuses(
        visitor.command(tenancy.inviteMember, {
          email: newEmail(),
          fullName: "X",
          roles: ["admin"],
        }),
        "ACCESS_ENDED",
      );
      expect(await me(visitor)).toMatchObject({ organizations: [], active: null });
      // I-ID-6: the person stays in the records, and can come back.
      expect(await directory(owner)).toHaveLength(2);
      await product.join(owner, email, ["member"], visitor);
      expect((await me(visitor)).active).toMatchObject({
        roles: ["member"],
        membershipVersion: 3,
      });
    },
  );

  describe("PLT-170 a suspended member", () => {
    const suspended = async (roles: ("admin" | "member" | "owner")[]) => {
      const owner = await product.owner(newEmail());
      const email = newEmail();
      const { visitor, personId } = await product.join(owner, email, roles);
      await owner.command(tenancy.suspendMember, { personId });
      return { owner, visitor, personId, email };
    };

    it("is back on the very next request, with the same roles", async () => {
      const { owner, visitor, personId } = await suspended(["admin", "member"]);
      await refuses(visitor.query(tenancy.members, {}), "ACCESS_ENDED");
      await owner.command(tenancy.reactivateMember, { personId });
      // Being suspended took the company out of their session, so they open it again.
      await visitor.command(tenancy.switchOrganization, {
        organizationId: owner.organizationId ?? "",
      });
      await visitor.query(tenancy.members, {});
      expect((await me(visitor)).active).toMatchObject({
        roles: ["admin", "member"],
        membershipVersion: 3,
      });
      const audit = await sql<{ changes: unknown; target_ids: string[] }>(
        "select changes, target_ids from audit.audit_event where org_id = $1 and command = $2",
        owner.organizationId,
        "tenancy.reactivateMember",
      );
      expect(audit).toEqual([
        {
          changes: { status: { from: "suspended", to: "active" } },
          target_ids: [personId],
        },
      ]);
    });

    it("comes back once only, and not after being removed", async () => {
      const { owner, personId } = await suspended(["member"]);
      const reactivate = () => owner.command(tenancy.reactivateMember, { personId });
      await reactivate();
      await refuses(reactivate(), "WRONG_STATUS");
      await owner.command(tenancy.removeMember, { personId });
      await refuses(reactivate(), "NOT_FOUND");
    });

    it("is not brought back by an Admin when they are an Owner", async () => {
      const { owner, personId } = await suspended(["owner"]);
      const admin = await product.join(owner, newEmail(), ["admin"]);
      const attempt = (visitor: Visitor) =>
        visitor.command(tenancy.reactivateMember, { personId });
      await refuses(attempt(admin.visitor), "FORBIDDEN");
      expect((await list(owner)).items).toContainEqual(
        expect.objectContaining({ personId, status: "suspended" }),
      );
      await attempt(owner);
    });

    it("cannot be reached by a Member, or from another company", async () => {
      const { owner, personId } = await suspended(["member"]);
      const member = await product.join(owner, newEmail(), ["member"]);
      const stranger = await product.owner(newEmail());
      const attempt = (visitor: Visitor) =>
        visitor.command(tenancy.reactivateMember, { personId });
      await refuses(attempt(member.visitor), "FORBIDDEN");
      await refuses(attempt(stranger), "NOT_FOUND");
    });

    it("has to be an active person first, and the answer says so", async () => {
      const { owner, visitor, personId, email } = await suspended(["admin"]);
      await owner.command(tenancy.deactivatePerson, { personId, endDate: "2020-01-01" });
      const { message } = await refuses(
        owner.command(tenancy.reactivateMember, { personId }),
        "PERSON_INACTIVE",
      );
      expect(message).toContain("Make them active first");
      await product.join(owner, email, ["member"], visitor);
      expect((await me(visitor)).active?.roles).toEqual(["member"]);
    });

    it("leaves no open invitation that would change their roles later", async () => {
      const { owner, personId, email } = await suspended(["member"]);
      const admin = await product.join(owner, newEmail(), ["admin"]);
      const invite = (roles: ("owner" | "admin")[]) =>
        owner.command(tenancy.inviteMember, { email, fullName: "X", roles });
      await invite(["owner"]);
      const reactivate = (visitor: Visitor) =>
        visitor.command(tenancy.reactivateMember, { personId });
      await refuses(reactivate(admin.visitor), "FORBIDDEN");
      await invite(["admin"]);
      await reactivate(admin.visitor);
      expect((await list(owner)).items).toContainEqual(
        expect.objectContaining({ personId, status: "active", roles: ["member"] }),
      );
    });
  });

  it("DOM-009-A4 a role that is taken away is gone on the very next request", async () => {
    const owner = await product.owner(newEmail());
    const { visitor, personId } = await product.join(owner, newEmail(), ["admin"]);
    await visitor.query(tenancy.members, {});
    await owner.command(tenancy.changeMemberRoles, { personId, roles: ["member"] });
    await refuses(visitor.query(tenancy.members, {}), "FORBIDDEN");
    expect((await me(visitor)).active?.membershipVersion).toBe(2);
  });

  it("DOM-002-S3 finds nothing of company B while company A is active", async () => {
    const email = newEmail();
    const both = await product.owner(email, "Company A");
    const companyA = both.organizationId;
    const hostB = await product.owner(newEmail(), "Company B");
    await product.join(hostB, email, ["owner"], both);
    const inB = (await me(both)).active;
    await both.command(tenancy.switchOrganization, { organizationId: companyA });
    both.organizationId = companyA;
    const { status } = await refuses(
      both.query(people.person, { publicId: inB?.personPublicId ?? "" }),
      "NOT_FOUND",
    );
    expect(status).toBe(404);
    await refuses(
      both.command(tenancy.suspendMember, { personId: inB?.personId ?? "" }),
      "NOT_FOUND",
    );
    expect((await me(both)).organizations.map(({ name }) => name)).toEqual([
      "Company A",
      "Company B",
    ]);
  });

  it("refuses an old tab that still believes in the other company", async () => {
    const email = newEmail();
    const person = await product.owner(email, "First");
    const first = person.organizationId;
    await product.createCompany(person, "Second");
    person.organizationId = first;
    await refuses(
      person.command(tenancy.updateOrganization, { name: "Wrong one" }),
      "ORGANIZATION_MISMATCH",
    );
    (person as Visitor).organizationId = null;
    await refuses(person.query(tenancy.members, {}), "ORGANIZATION_MISMATCH");
    await refuses(
      person.command(tenancy.switchOrganization, { organizationId: newUuid() }),
      "NOT_FOUND",
    );
  });

  it("DOM-009 §4 an Admin cannot make, change or remove an Owner", async () => {
    const owner = await product.owner(newEmail());
    const ownerId = await personIdOf(owner);
    const admin = await product.join(owner, newEmail(), ["admin"]);
    const member = await product.join(owner, newEmail(), ["member"]);
    const { visitor } = admin;
    for (const attempt of [
      () =>
        visitor.command(tenancy.changeMemberRoles, {
          personId: member.personId,
          roles: ["owner"],
        }),
      () =>
        visitor.command(tenancy.changeMemberRoles, {
          personId: admin.personId,
          roles: ["owner", "admin"],
        }),
      () =>
        visitor.command(tenancy.changeMemberRoles, {
          personId: ownerId,
          roles: ["member"],
        }),
      () => visitor.command(tenancy.suspendMember, { personId: ownerId }),
      () => visitor.command(tenancy.removeMember, { personId: ownerId }),
      () =>
        visitor.command(tenancy.deactivatePerson, {
          personId: ownerId,
          endDate: "2020-01-01",
        }),
      () => visitor.command(tenancy.transferOwnership, { personId: admin.personId }),
      () =>
        visitor.command(tenancy.inviteMember, {
          email: newEmail(),
          fullName: "X",
          roles: ["owner"],
        }),
    ]) {
      await refuses(attempt(), "FORBIDDEN");
    }
    await visitor.command(tenancy.changeMemberRoles, {
      personId: member.personId,
      roles: ["admin"],
    });
  });

  it("an Admin cannot replace or withdraw the invitation of an Owner", async () => {
    const owner = await product.owner(newEmail());
    const admin = await product.join(owner, newEmail(), ["admin"]);
    const email = newEmail();
    const { result } = await owner.command(tenancy.inviteMember, {
      email,
      fullName: "X",
      roles: ["owner"],
    });
    await refuses(
      admin.visitor.command(tenancy.inviteMember, {
        email,
        fullName: "X",
        roles: ["member"],
      }),
      "FORBIDDEN",
    );
    await refuses(
      admin.visitor.command(tenancy.removeMember, { personId: result.personId }),
      "FORBIDDEN",
    );
    for (const endDate of ["2020-01-01", "2999-01-01"]) {
      await refuses(
        admin.visitor.command(tenancy.deactivatePerson, {
          personId: result.personId,
          endDate,
        }),
        "FORBIDDEN",
      );
    }
    expect((await list(owner)).items).toContainEqual(
      expect.objectContaining({ email, status: "invited", roles: ["owner"] }),
    );
    const items = await directory(owner);
    expect(items.find(({ id }) => id === result.personId)).toMatchObject({
      status: "active",
      endDate: null,
    });
    await owner.command(tenancy.deactivatePerson, {
      personId: result.personId,
      endDate: "2020-01-01",
    });
    expect((await list(owner)).items.map((member) => member.email)).not.toContain(email);
  });

  it("hands the ownership over", async () => {
    const owner = await product.owner(newEmail());
    const next = await product.join(owner, newEmail(), ["admin"]);
    await owner.command(tenancy.transferOwnership, { personId: next.personId });
    expect((await me(owner)).active?.roles).toEqual(["admin"]);
    expect((await me(next.visitor)).active?.roles).toEqual(["owner"]);
    await refuses(
      next.visitor.command(tenancy.transferOwnership, { personId: next.personId }),
      "VALIDATION_FAILED",
    );
  });

  it("refuses a role change that was based on an old version", async () => {
    const owner = await product.owner(newEmail());
    const { personId } = await product.join(owner, newEmail(), ["member"]);
    const change = (version: number) =>
      owner.command(tenancy.changeMemberRoles, { personId, roles: ["admin"], version });
    expect((await change(1)).versions).toEqual({ [personId]: 2 });
    await refuses(change(1), "VERSION_CONFLICT", { version: 2 });
  });
});
