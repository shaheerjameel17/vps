// Fictional companies for local work and tests (ARC-008 §2). The same tier always gives the
// same rows, ids included. A later module adds its tables to `rowsOf`.
import { randomBytes, scryptSync } from "node:crypto";
import type { ObjectType, Role } from "@vps/contracts";
import { deliveryRecords, deliveryRows } from "./seed-delivery";
import { digest, idOf, publicIdOf } from "./seed-ids";
import { peopleRecords, peopleRows } from "./seed-people";

/** How much each organization has (ARC-008 §2). */
export const tiers = {
  S: { people: 30, projects: 20, tasks: 2000 },
  M: { people: 500, projects: 300, tasks: 60_000 },
} as const;
export type Tier = keyof typeof tiers;

/** Every seeded login has this password. The data exists on local databases only. */
export const seedPassword = "local-password-only";

export type SeedPerson = {
  /** The row in tenancy.person, and a login if the person has one. */
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  userId: string | null;
  membershipId: string | null;
  roles: Role[];
  status: "active" | "suspended" | "removed" | "invited" | "none";
};
export type SeedOrganization = {
  id: string;
  workspaceId: string;
  legalEntityId: string;
  name: string;
  slug: string;
  timeZone: string;
  currency: string;
  people: SeedPerson[];
  /** The records of the product modules, for a test that needs some of each kind. */
  records: SeedRecords;
};
export type SeedRecord = {
  id: string;
  publicId: string;
  /** What people call it, for a record that has such a name. */
  key?: string;
};
export type SeedRecords = Record<
  Exclude<ObjectType, "organization" | "person">,
  SeedRecord[]
>;

export type Row = Record<string, unknown>;
/** The rows of some tables, parents first. */
export type TableRows = [table: string, rows: Row[]][];
const rowsAtOnce = 5000;
type Query = (text: string, values?: unknown[]) => Promise<unknown>;

const companies = [
  { name: "Northwind Studio", timeZone: "Europe/London", currency: "GBP" },
  { name: "Harbour Engineering", timeZone: "Australia/Sydney", currency: "AUD" },
] as const;

const firstNames =
  "Ada Ben Cleo Dev Edda Finn Greta Hugo Iris Jonas Kira Leo Mina Nils Orla Pavel Quinn Rosa Sami Tess".split(
    " ",
  );
const lastNames =
  "Abbott Berg Castell Dorsey Ekholm Farrow Grieve Holt Ivers Jansen Kell Lindgren Marlow Norling Oakes Penrose Quist Rowe Sander Thorne Ulmer Vance Whitlock".split(
    " ",
  );

/** Works in both companies, for everything that is about switching between them. */
const sharedEmail = (run: string) =>
  run ? `both@${run}.example.com` : "both@example.com";

/** One person, active with a login unless told otherwise. */
export function createPerson(
  slug: string,
  key: string,
  values: Partial<Pick<SeedPerson, "email" | "fullName" | "roles" | "status">> = {},
): SeedPerson {
  const name = `${slug} ${key}`;
  const email = values.email ?? `${key}@${slug}.example.com`;
  const status = values.status ?? "active";
  const hasLogin = status !== "invited" && status !== "none";
  return {
    id: idOf(`person ${name}`),
    publicId: publicIdOf(`person ${name}`),
    fullName: "Sample Person",
    roles: ["member"],
    ...values,
    email,
    status,
    userId: hasLogin ? idOf(`user ${email}`) : null,
    membershipId: hasLogin ? idOf(`membership ${name}`) : null,
  };
}

function createPeople(slug: string, count: number, run: string): SeedPerson[] {
  const known: SeedPerson[] = [
    createPerson(slug, "owner", { fullName: "Olive Owner", roles: ["owner"] }),
    createPerson(slug, "admin", { fullName: "Alex Admin", roles: ["admin"] }),
    createPerson(slug, "member", { fullName: "Morgan Member" }),
    createPerson(slug, "both", { fullName: "Billie Both", email: sharedEmail(run) }),
    createPerson(slug, "suspended", { fullName: "Sasha Suspended", status: "suspended" }),
    createPerson(slug, "former", { fullName: "Frankie Former", status: "removed" }),
    createPerson(slug, "invited", { fullName: "Indy Invited", status: "invited" }),
    createPerson(slug, "contractor", { fullName: "Casey Contractor", status: "none" }),
  ];
  const others = Array.from({ length: count - known.length }, (_, index) => {
    const first = firstNames[index % firstNames.length] ?? "";
    const last = lastNames[(index * 5 + slug.length) % lastNames.length] ?? "";
    const key = `${first}.${last}.${index + 1}`.toLowerCase();
    return createPerson(slug, key, { fullName: `${first} ${last}` });
  });
  return [...known, ...others];
}

/** The two companies of a tier, as data. With the name of a run, two that nobody else has. */
export function createTenants(
  tier: Tier,
  run = "",
): [SeedOrganization, SeedOrganization] {
  const build = ({ name: company, ...settings }: (typeof companies)[number]) => {
    const name = run ? `${company} ${run}` : company;
    const slug = name.toLowerCase().replaceAll(" ", "-");
    const people = createPeople(slug, tiers[tier].people, run);
    return {
      id: idOf(`organization ${slug}`),
      workspaceId: idOf(`workspace ${slug}`),
      legalEntityId: idOf(`legal entity ${slug}`),
      name,
      slug,
      ...settings,
      people,
      records: {
        ...peopleRecords(slug, people),
        ...deliveryRecords(slug, people, tiers[tier]),
      },
    };
  };
  return [build(companies[0]), build(companies[1])];
}

/** In the form that Better Auth's scrypt check expects. */
function hashPassword(password: string): string {
  const salt =
    password === seedPassword
      ? digest("seed password").toString("hex").slice(0, 32)
      : randomBytes(16).toString("hex");
  const options = { N: 16_384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 };
  return `${salt}:${scryptSync(password, salt, 64, options).toString("hex")}`;
}

function loginRows(
  organizations: readonly SeedOrganization[],
  loginPassword: string,
): TableRows {
  const password = hashPassword(loginPassword);
  // The organization a first sign-in opens. A person in two of them starts in the first.
  const firstOrganization = new Map(
    organizations
      .toReversed()
      .flatMap(({ id, people }) =>
        people
          .filter(({ status }) => status === "active")
          .map(({ userId }) => [userId, id] as const),
      ),
  );
  const people = new Map(
    organizations
      .flatMap(({ people }) => people)
      .map((person) => [person.userId, person]),
  );
  people.delete(null);
  const logins = [...people.values()].map(({ userId, email, fullName }) => ({
    id: userId,
    authId: idOf(`login ${email}`),
    email,
    fullName,
  }));
  return [
    [
      "identity.auth_user",
      logins.map(({ authId, email, fullName }) => ({
        id: authId,
        name: fullName,
        email,
        email_verified: true,
      })),
    ],
    [
      "identity.auth_account",
      logins.map(({ authId, email }) => ({
        id: idOf(`account ${email}`),
        user_id: authId,
        account_id: authId,
        provider_id: "credential",
        password,
      })),
    ],
    [
      'identity."user"',
      logins.map(({ id, authId, email, fullName }) => ({
        id,
        auth_subject: authId,
        email,
        display_name: fullName,
        last_organization_id: firstOrganization.get(id) ?? null,
      })),
    ],
  ];
}

/** The rows of one organization, parents first. */
function rowsOf(organization: SeedOrganization): TableRows {
  const { id: org_id, people, name, slug, timeZone, currency } = organization;
  const members = people.filter(({ membershipId }) => membershipId !== null);
  const invited = people.filter(({ status }) => status === "invited");
  return [
    [
      "tenancy.organization",
      [
        {
          id: org_id,
          name,
          slug,
          reporting_timezone: timeZone,
          reporting_currency: currency,
        },
      ],
    ],
    [
      "tenancy.workspace",
      [
        {
          id: organization.workspaceId,
          org_id,
          name,
          scheduling_timezone_default: timeZone,
        },
      ],
    ],
    [
      "tenancy.legal_entity",
      [
        {
          id: organization.legalEntityId,
          org_id,
          public_id: publicIdOf(`legal entity ${slug}`),
          display_name: name,
          legal_name: `${name} Ltd`,
          default_currency: currency,
          is_default: true,
        },
      ],
    ],
    [
      "tenancy.person",
      people.map((person) => ({
        id: person.id,
        org_id,
        public_id: person.publicId,
        full_name: person.fullName,
        work_email: person.email,
        employment_type: person.status === "none" ? "contractor" : "employee",
        user_id: person.userId,
        start_date: "2026-01-05",
      })),
    ],
    [
      "tenancy.org_membership",
      members.map((person) => ({
        id: person.membershipId,
        org_id,
        person_id: person.id,
        user_id: person.userId,
        roles: person.roles,
        status: person.status,
      })),
    ],
    [
      "tenancy.workspace_membership",
      members.map((person) => ({
        org_id,
        workspace_id: organization.workspaceId,
        org_membership_id: person.membershipId,
      })),
    ],
    [
      "tenancy.invitation",
      invited.map((person) => ({
        id: idOf(`invitation ${person.id}`),
        org_id,
        person_id: person.id,
        email: person.email,
        roles: person.roles,
        // No link was ever sent, so nobody can use it. Far away, so the list stays the same.
        expires_at: "2099-01-01T00:00:00Z",
      })),
    ],
    ...peopleRows(organization),
    ...deliveryRows(organization),
  ];
}

/**
 * Writes the two companies as the schema owner, in one transaction. The policies hold for the
 * owner too, so every row is written inside its own organization.
 */
export async function seedTenants(
  query: Query,
  tier: Tier,
  organizations = createTenants(tier),
  password = seedPassword,
): Promise<[SeedOrganization, SeedOrganization]> {
  const insert = async (tables: TableRows) => {
    for (const [table, rows] of tables) {
      const columns = Object.keys(rows[0] ?? {})
        .map((column) => `"${column}"`)
        .join(", ");
      // In parts: a small server has no memory for one statement with 60,000 tasks.
      for (let start = 0; start < rows.length; start += rowsAtOnce) {
        await query(
          `insert into ${table} (${columns})
           select ${columns} from jsonb_populate_recordset(null::${table}, $1)`,
          [JSON.stringify(rows.slice(start, start + rowsAtOnce))],
        );
      }
    }
  };
  await query("begin");
  await insert(loginRows(organizations, password));
  for (const organization of organizations) {
    await query("select set_config('app.org_id', $1, true)", [organization.id]);
    await insert(rowsOf(organization));
  }
  await query("commit");
  return organizations;
}

/** Gives every login of these companies another password, and ends their sessions. */
export async function setSeedPassword(
  query: Query,
  organizations: readonly SeedOrganization[],
  password: string,
): Promise<void> {
  const emails = organizations.flatMap(({ people }) => people.map(({ email }) => email));
  const logins = "select id from identity.auth_user where email = any($1)";
  await query("begin");
  await query(
    `update identity.auth_account set password = $2
     where provider_id = 'credential' and user_id in (${logins})`,
    [emails, hashPassword(password)],
  );
  await query(`delete from identity.auth_session where user_id in (${logins})`, [emails]);
  await query("commit");
}
