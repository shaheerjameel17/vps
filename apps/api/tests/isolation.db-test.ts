// The adversarial suite of DOM-009 §6. The endpoints come from the registry and the tables
// from the database, so a new one is covered without anybody remembering.
//
// Not applicable yet, because nothing they need exists: A2 (no rates before S2), A3 (no
// projects before the delivery module) and A8 (no teams or aggregates before S2). Their
// capabilities and scopes are tested in server/platform/authz/tests/policy.test.ts.
import type { CommandDefinition, QueryDefinition } from "@vps/contracts";
import { headers, tenancy } from "@vps/contracts";
import { holds } from "@vps/server-platform/authz";
import { newUuid } from "@vps/server-platform/kernel";
import {
  createPerson,
  endpointName,
  endpoints,
  fieldsOf,
  referencesOf,
  sampleInput,
  type Endpoint,
  type SeedOrganization,
  type SeedPerson,
} from "@vps/test-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Visitor } from "./support/product";

const inOrganization = endpoints.filter(({ scope }) => scope === "organization");
const withReferences = endpoints.filter((endpoint) => referencesOf(endpoint).length > 0);
const named = (list: readonly Endpoint[]) =>
  list.map((endpoint) => [endpointName(endpoint), endpoint] as const);

const call = (visitor: Visitor, endpoint: Endpoint, input: Record<string, unknown>) =>
  endpoint.kind === "command"
    ? visitor.command(endpoint as CommandDefinition, input)
    : visitor.query(endpoint as QueryDefinition, input);

/** The id of a record of an organization, in the form that the field takes. */
type IdField = NonNullable<ReturnType<typeof fieldsOf>[number]["id"]>;
const idIn = (organization: SeedOrganization, person: SeedPerson) => (id: IdField) => {
  if (id.use === "new") return newUuid();
  if (id.object === "organization") return organization.id;
  return id.use === "public" ? person.publicId : person.id;
};

const tenantTables = `
  select format('%I.%I', n.nspname, c.relname) as name,
    case when c.oid = 'tenancy.organization'::regclass then 'id' else 'org_id' end as key,
    has_table_privilege('vps_app', c.oid, 'select') as readable,
    has_table_privilege('vps_app', c.oid, 'update') as updatable
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and (c.oid = 'tenancy.organization'::regclass or exists (
    select 1 from pg_attribute a
    where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped))
  order by 1`;
type TenantTable = { name: string; key: string; readable: boolean; updatable: boolean };

async function startTenants() {
  const product = await startProduct();
  const [mine, theirs] = await product.database.seedTenants();
  const target = theirs.people.find(({ fullName }) => fullName === "Morgan Member");
  const own = mine.people.find(({ fullName }) => fullName === "Morgan Member");
  if (!target || !own) throw new Error("The sample data has no Morgan Member.");
  const attacker = await product.seeded(mine, "Olive Owner");
  // Gives the other company rows in the audit, idempotency and job tables as well.
  const victim = await product.seeded(theirs, "Olive Owner");
  await victim.command(tenancy.inviteMember, {
    email: "guest@example.com",
    fullName: "Invited Person",
    roles: ["member"],
  });
  await product.settled();
  const tables = await product.database.query<TenantTable>("admin", tenantTables);
  /** Every row of the other company, in every table. */
  const theirRows = async () =>
    Promise.all(
      tables.map(async ({ name, key }) => ({
        name,
        rows: await product.database.query(
          "admin",
          `select to_jsonb(t) as row from ${name} t where ${key} = $1 order by to_jsonb(t)::text`,
          [theirs.id],
        ),
      })),
    );
  return { product, mine, theirs, own, target, attacker, victim, tables, theirRows };
}
type Tenants = Awaited<ReturnType<typeof startTenants>>;

/** Row-level security would hide a query that forgot its organization, and the other way
 * round. So the same requests run twice: the second time only the queries protect. */
describe.each([
  ["with row-level security", true],
  ["by the queries alone, with row-level security off", false],
])("ENG-004 §4 two companies %s", (_label, hasPolicies) => {
  let tenants: Tenants;
  let before: Awaited<ReturnType<Tenants["theirRows"]>>;
  beforeAll(async () => {
    tenants = await startTenants();
    if (!hasPolicies) {
      for (const { name } of tenants.tables) {
        await tenants.product.database.query(
          "admin",
          `alter table ${name} disable row level security`,
        );
      }
    }
    before = await tenants.theirRows();
  });
  afterAll(async () => {
    await expectQuietLogs(tenants.product);
    await tenants.product.stop();
  });

  it("is a fair test: both companies are there, and only the policies differ", async () => {
    const rows = await tenants.product.database.query<{ name: string }>(
      "app",
      "select name from tenancy.organization",
    );
    expect(rows).toHaveLength(hasPolicies ? 0 : 2);
    expect(before.filter(({ rows }) => rows.length === 0)).toEqual([]);
    expect(withReferences.length).toBeGreaterThan(5);
  });

  it.each(named(withReferences))(
    "DOM-009-A1 DOM-009-A5 %s does not find another company's records",
    async (_name, endpoint) => {
      const { attacker, mine, theirs, own, target } = tenants;
      const valid = sampleInput(endpoint, idIn(mine, own));
      const foreign = sampleInput(endpoint, idIn(theirs, target));
      const otherKinds = [mine.workspaceId, mine.legalEntityId, own.membershipId];
      for (const { name, id } of referencesOf(endpoint)) {
        // One id at a time, so that an own parent never opens a foreign child (A5).
        const attempt = (value: unknown) =>
          refuses(call(attacker, endpoint, { ...valid, [name]: value }), "NOT_FOUND");
        const refused = await attempt(foreign[name]);
        expect(refused.status).toBe(404);
        // The answer is the same as for a record that never existed.
        const unknown = id?.use === "public" ? "0".repeat(17) : newUuid();
        const missing = await attempt(unknown);
        expect(refused.message).toBe(missing.message);
        expect(refused.details).toEqual(missing.details);
        if (id?.use === "reference") {
          for (const other of otherKinds) await attempt(other);
        }
      }
    },
  );

  it.each(named(inOrganization))(
    "DOM-009-A1 %s refuses to work in a company that is not the active one",
    async (_name, endpoint) => {
      const { attacker, mine, theirs, target } = tenants;
      attacker.organizationId = theirs.id;
      await refuses(
        call(attacker, endpoint, sampleInput(endpoint, idIn(theirs, target))),
        "ORGANIZATION_MISMATCH",
      );
      attacker.organizationId = mine.id;
    },
  );

  it("DOM-009-A1 no answer names anything of the other company", async () => {
    const { attacker, mine, own, theirs } = tenants;
    const foreign = [theirs, ...theirs.people]
      .filter((entry) => !("email" in entry) || entry.email !== "both@example.com")
      .flatMap((entry) => [
        entry.id,
        "publicId" in entry ? entry.publicId : entry.slug,
        "email" in entry ? entry.email : entry.name,
      ]);
    for (const endpoint of endpoints.filter(({ kind }) => kind === "query")) {
      const answer = JSON.stringify(
        await call(attacker, endpoint, sampleInput(endpoint, idIn(mine, own))),
      );
      expect(foreign.filter((value) => answer.includes(value))).toEqual([]);
    }
  });

  it.each(named(endpoints.filter((endpoint) => fieldsOf(endpoint).some(isNew))))(
    "%s cannot take over the id of another company's record",
    async (_name, endpoint) => {
      const { attacker, mine, own, theirs, target } = tenants;
      const input = sampleInput(endpoint, (id, field) =>
        fieldsOf(endpoint).some((entry) => entry.name === field && isNew(entry))
          ? idIn(theirs, target)({ ...id, use: "reference" })
          : idIn(mine, own)(id),
      );
      await refuses(call(attacker, endpoint, input), "VALIDATION_FAILED");
    },
  );

  it("changed nothing in the other company", async () => {
    await tenants.product.settled();
    expect(await tenants.theirRows()).toEqual(before);
  });

  // Last, because these requests succeed and change things.
  it.each(named(withReferences))(
    "%s does find an own record, so the refusals above mean something",
    async (_name, endpoint) => {
      const { attacker, mine } = tenants;
      const person = mine.people[10 + withReferences.indexOf(endpoint)];
      if (!person) throw new Error("The sample data is too small.");
      await call(attacker, endpoint, sampleInput(endpoint, idIn(mine, person)));
    },
  );
});

function isNew({ id }: ReturnType<typeof fieldsOf>[number]) {
  return id?.use === "new";
}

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
      for (const { name, key, updatable } of tables) {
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
        ).rejects.toThrow(/row-level security/);
      }
      expect(await theirRows()).toEqual(before);
    });
  });

  it.each(named(endpoints))(
    "DOM-009-A6 %s refuses fields it does not have",
    async (_name, endpoint) => {
      const { attacker, mine, theirs, own } = tenants;
      const valid = sampleInput(endpoint, idIn(mine, own));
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
    const member = {
      userId: "x",
      membership: {
        organizationId: mine.id,
        personId: "x",
        roles: ["member" as const],
        version: 1,
      },
    };
    const lost = inOrganization.filter(
      ({ access }) =>
        access !== "member" && access !== "signed-in" && !holds(member, access),
    );
    expect(lost.length).toBeGreaterThan(5);
    const target = createPerson(mine.slug, "nobody");
    const attempt = (endpoint: Endpoint) =>
      call(admin, endpoint, sampleInput(endpoint, idIn(mine, target)));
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
    const { product, mine, own } = tenants;
    const stranger = product.visitor();
    stranger.organizationId = mine.id;
    await refuses(
      call(stranger, endpoint, sampleInput(endpoint, idIn(mine, own))),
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
      return (await both.query(tenancy.people, {})).items.map(({ id }) => id);
    };
    const idOf = (organization: SeedOrganization) =>
      organization.people.find(({ fullName }) => fullName === "Billie Both")?.id;
    expect(await seen(mine)).toEqual([idOf(mine)]);
    expect(await seen(theirs)).toEqual([idOf(theirs)]);
  });
});
