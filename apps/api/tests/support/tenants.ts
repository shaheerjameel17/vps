// The two sample companies and every endpoint, for the suites that attack one from the other.
import type { CommandDefinition, QueryDefinition } from "@vps/contracts";
import { tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import {
  endpointName,
  endpoints,
  fieldsOf,
  referencesOf,
  type Endpoint,
  type SeedOrganization,
} from "@vps/test-kit";
import { startProduct, type Visitor } from "./product";

export const inOrganization = endpoints.filter(({ scope }) => scope === "organization");
export const withReferences = endpoints.filter(
  (endpoint) => referencesOf(endpoint).length > 0,
);
export const named = (list: readonly Endpoint[]) =>
  list.map((endpoint) => [endpointName(endpoint), endpoint] as const);

export const call = (
  visitor: Visitor,
  endpoint: Endpoint,
  input: Record<string, unknown>,
) =>
  endpoint.kind === "command"
    ? visitor.command(endpoint as CommandDefinition, input)
    : visitor.query(endpoint as QueryDefinition, input);

/** The id of a record of an organization, in the form that the field takes. */
type IdField = NonNullable<ReturnType<typeof fieldsOf>[number]["id"]>;
export const idIn = (organization: SeedOrganization, index: number) => (id: IdField) => {
  if (id.use === "new") return newUuid();
  if (id.object === "organization") return organization.id;
  const records =
    id.object === "person" ? organization.people : organization.records[id.object];
  const record = records[index % records.length];
  if (!record) throw new Error(`The sample data has no ${id.object}.`);
  if (id.use === "key") {
    if ("key" in record && record.key) return record.key;
    throw new Error(`A ${id.object} of the sample data has no key.`);
  }
  return id.use === "public" ? record.publicId : record.id;
};
/** Morgan Member's place in the list of people: a record that nobody else needs. */
export const sample = 2;

const tenantTables = `
  select format('%I.%I', n.nspname, c.relname) as name,
    case when c.oid = 'tenancy.organization'::regclass then 'id' else 'org_id' end as key,
    has_table_privilege('vps_app', c.oid, 'select') as readable,
    has_table_privilege('vps_app', c.oid, 'update') as updatable,
    has_table_privilege('vps_app', c.oid, 'insert') as insertable
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and (c.oid = 'tenancy.organization'::regclass or exists (
    select 1 from pg_attribute a
    where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped))
  order by 1`;
type TenantTable = {
  name: string;
  key: string;
  readable: boolean;
  updatable: boolean;
  insertable: boolean;
};

export async function startTenants() {
  const product = await startProduct({ isCrowded: true });
  const [mine, theirs] = await product.database.seedTenants();
  const own = mine.people[sample];
  if (own?.fullName !== "Morgan Member") throw new Error("The sample data moved.");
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
  return { product, mine, theirs, own, attacker, victim, tables, theirRows };
}
export type Tenants = Awaited<ReturnType<typeof startTenants>>;

export function isNew({ id }: ReturnType<typeof fieldsOf>[number]) {
  return id?.use === "new";
}
