// A list and a single record must agree: the condition for a query lets through exactly the
// records that `can` allows (DOM-009 §5). Read as the superuser, so that no policy helps.
import { capabilities, roles } from "@vps/contracts";
import { createTestDatabase, type TestDatabase } from "@vps/test-kit";
import { sql } from "kysely";
import { afterAll, beforeAll, expect, it } from "vitest";
import { openDatabase, type Database, type MemberActor } from "../../kernel/public";
import { can, scopeFilter } from "../public";

let clone: TestDatabase;
let database: Database;
beforeAll(async () => {
  clone = await createTestDatabase();
  database = openDatabase(clone.urls.admin);
});
afterAll(async () => {
  await database.close();
  await clone.drop();
});

it("scopeFilter shows the records that can() allows, for every role and capability", async () => {
  const [organization, other] = await clone.seedTenants();
  const records = [organization, other].flatMap(({ id, people }) =>
    people.map((person) => ({ organizationId: id, personId: person.id })),
  );
  const personId = organization.people[2]?.id ?? "";
  let shown = 0;
  for (const capability of capabilities) {
    for (const role of roles) {
      const actor: MemberActor = {
        userId: "user",
        membership: {
          organizationId: organization.id,
          personId,
          roles: [role],
          version: 1,
        },
      };
      const filter = scopeFilter(actor, capability, {
        organization: "person.org_id",
        person: "person.id",
      });
      const { rows } = await sql<{ id: string }>`
        select id from tenancy.person as person where ${filter}`.execute(
        database.unscoped(),
      );
      const allowed = records.filter((record) => can(actor, capability, record));
      expect(rows.map(({ id }) => id).sort(), `${role} ${capability}`).toEqual(
        allowed.map((record) => record.personId).sort(),
      );
      shown += rows.length;
    }
  }
  expect(shown).toBeGreaterThan(records.length);
});
