// The adversarial suite of DOM-009 §6. The endpoints come from the registry and the tables
// from the database, so a new one is covered without anybody remembering.
//
// Not applicable yet, because nothing they need exists: A2 (no rates before S2), A3 (no
// projects before the delivery module) and A8 (no teams or aggregates before S2). Their
// capabilities and scopes are tested in server/platform/authz/tests/policy.test.ts.
// isolation-policies and isolation-queries hold the part that attacks one company from another.
import { headers, people, tenancy } from "@vps/contracts";
import { holds } from "@vps/server-platform/authz";
import {
  endpoints,
  fieldsOf,
  sampleInput,
  type Endpoint,
  type SeedOrganization,
} from "@vps/test-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { refuses } from "./support/expect";
import {
  call,
  idIn,
  inOrganization,
  named,
  sample,
  startTenants,
  type Tenants,
} from "./support/tenants";

describe("DOM-009 §6 one company", () => {
  let tenants: Tenants;
  beforeAll(async () => {
    tenants = await startTenants();
  });
  afterAll(() => tenants.product.stop());

  describe("DOM-009-A7 with a query that forgot its organization", () => {
    const inside = (statement: string, organizationId: string) => `
      begin;
      select set_config('app.org_id', '${organizationId}', true);
      ${statement};
      rollback;`;

    it("no table shows a row of another company", async () => {
      const { tables, mine, theirs, product } = tenants;
      expect(tables.length).toBeGreaterThan(9);
      for (const { name, key, readable } of tables) {
        const [all] = await product.database.query<{ count: number }>(
          "admin",
          `select count(*)::int as count from ${name} where ${key} = $1`,
          [theirs.id],
        );
        expect(all?.count, `${name} has rows to steal`).toBeGreaterThan(0);
        if (!readable) continue;
        // The app role reads everything it can, with its own company as the context.
        const seen = await product.database.query<{ org: string | null }>(
          "app",
          `with context as materialized (select set_config('app.org_id', $1, false))
           select distinct ${key}::text as org from context, ${name}`,
          [mine.id],
        );
        expect(
          seen.filter(({ org }) => org !== null && org !== mine.id),
          name,
        ).toEqual([]);
        const without = await product.database.query(
          "app",
          `select 1 from ${name} where ${key} is not null`,
        );
        expect(without, `${name} without a context`).toEqual([]);
      }
    });

    it("no table lets a row be changed, moved or added in another company", async () => {
      const { tables, mine, theirs, theirRows, product } = tenants;
      const before = await theirRows();
      for (const { name, key, updatable, insertable } of tables) {
        if (updatable) {
          await product.database.query(
            "app",
            inside(`update ${name} set ${key} = ${key}`, mine.id).replace(
              "rollback",
              "commit",
            ),
          );
        }
        const copy = `insert into ${name}
          select (jsonb_populate_record(null::${name}, to_jsonb(t))).*
          from jsonb_populate_record(null::${name}, '${JSON.stringify({
            [key]: theirs.id,
          })}') t`;
        await expect(
          product.database.query("app", inside(copy, mine.id)),
          name,
        ).rejects.toThrow(insertable ? /row-level security/ : /permission denied/);
      }
      expect(await theirRows()).toEqual(before);
    });
  });

  it.each(named(endpoints))(
    "DOM-009-A6 %s refuses fields it does not have",
    async (_name, endpoint) => {
      const { attacker, mine, theirs, own } = tenants;
      const valid = sampleInput(endpoint, idIn(mine, sample));
      const smuggled = {
        org_id: theirs.id,
        orgId: theirs.id,
        organizationId: theirs.id,
        role: "owner",
        roles: ["owner"],
        userId: own.userId,
        status: "active",
        isAdmin: true,
      };
      const known = new Set(fieldsOf(endpoint).map(({ name }) => name));
      for (const [name, value] of Object.entries(smuggled)) {
        if (known.has(name)) continue;
        await refuses(
          call(attacker, endpoint, { ...valid, [name]: value }),
          "VALIDATION_FAILED",
        );
      }
    },
  );

  it("DOM-009-A4 every endpoint refuses at once what a lost role allowed", async () => {
    const { product, mine, attacker } = tenants;
    const admin = await product.seeded(mine, "Alex Admin");
    const asRole = (role: "admin" | "member") => ({
      userId: "x",
      membership: {
        organizationId: mine.id,
        personId: "x",
        roles: [role],
        version: 1,
      },
    });
    const lost = inOrganization.filter(
      ({ access }) =>
        access !== "member" &&
        access !== "signed-in" &&
        holds(asRole("admin"), access) &&
        !holds(asRole("member"), access),
    );
    expect(lost.length).toBeGreaterThan(5);
    const attempt = (endpoint: Endpoint) =>
      call(admin, endpoint, sampleInput(endpoint, idIn(mine, sample)));
    // While an Admin, the same requests get past the permission check.
    for (const endpoint of lost.filter(({ kind }) => kind === "query")) {
      await attempt(endpoint);
    }
    await attacker.command(tenancy.changeMemberRoles, {
      personId: admin.person.id,
      roles: ["member"],
    });
    for (const endpoint of lost) await refuses(attempt(endpoint), "FORBIDDEN");
    await attacker.command(tenancy.removeMember, { personId: admin.person.id });
    for (const endpoint of inOrganization)
      await refuses(attempt(endpoint), "ACCESS_ENDED");
  });

  it.each(named(endpoints))("%s asks for a sign-in", async (_name, endpoint) => {
    const { product, mine } = tenants;
    const stranger = product.visitor();
    stranger.organizationId = mine.id;
    await refuses(
      call(stranger, endpoint, sampleInput(endpoint, idIn(mine, sample))),
      "UNAUTHENTICATED",
    );
    expect(stranger.responses.at(-1)?.headers.get(headers.membershipVersion)).toBeNull();
  });

  it("keeps the data of two companies apart for a person who works in both", async () => {
    const { product, mine, theirs } = tenants;
    const both = await product.seeded(mine, "Billie Both");
    const seen = async (organization: SeedOrganization) => {
      await both.command(tenancy.switchOrganization, { organizationId: organization.id });
      both.organizationId = organization.id;
      const { items } = await both.query(people.people, {});
      return items.map(({ workEmail }) => workEmail).sort();
    };
    const active = (organization: SeedOrganization) =>
      organization.people.map(({ email }) => email);
    expect(await seen(mine)).toEqual(active(mine).sort());
    // The other company has invited a guest as well.
    expect(await seen(theirs)).toEqual([...active(theirs), "guest@example.com"].sort());
  });
});
