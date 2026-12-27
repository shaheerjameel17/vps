import { tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";

let product: Product;
beforeAll(async () => {
  product = await startProduct();
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

let people = 0;
const newEmail = () => `member-${(people += 1)}@example.com`;
const me = (visitor: Visitor) => visitor.query(tenancy.me, {});
const sql = <Row extends Record<string, unknown>>(text: string, ...values: unknown[]) =>
  product.database.query<Row>("admin", text, values);

describe("PLT-162 companies", () => {
  it("creates a company with its Owner, one workspace and one default legal entity", async () => {
    const owner = await product.owner(newEmail(), "Northwind Studio");
    const { active, organizations } = await me(owner);
    expect(active).toMatchObject({
      organizationId: owner.organizationId,
      roles: ["owner"],
      membershipVersion: 1,
    });
    expect(active?.capabilities).toContain("tenancy.roles.assign");
    expect(organizations.map(({ name }) => name)).toEqual(["Northwind Studio"]);
    expect(await owner.query(tenancy.organization, {})).toMatchObject({
      slug: expect.stringMatching(/^northwind-studio-[a-z0-9]{8}$/) as string,
      reportingTimezone: "Europe/London",
      weekStart: "monday",
    });
    const [counts] = await sql(
      `select (select count(*)::int from tenancy.workspace where org_id = $1) as workspaces,
        (select count(*)::int from tenancy.legal_entity
          where org_id = $1 and is_default and status = 'active') as entities,
        (select count(*)::int from tenancy.workspace_membership where org_id = $1) as places`,
      owner.organizationId,
    );
    expect(counts).toEqual({ workspaces: 1, entities: 1, places: 1 });
  });

  it("gives two companies with one name different slugs", async () => {
    const first = await product.owner(newEmail(), "Twin");
    const second = await product.owner(newEmail(), "Twin");
    const slugs = await Promise.all(
      [first, second].map(
        async (owner) => (await owner.query(tenancy.organization, {})).slug,
      ),
    );
    expect(slugs[0]).toMatch(/^twin-[a-z0-9]{8}$/);
    expect(slugs[0]).not.toBe(slugs[1]);
  });

  it("I-CMD-1 creates one company when the same request arrives many times at once", async () => {
    const person = await product.signedIn(newEmail());
    const input = {
      organizationId: newUuid(),
      name: "Once",
      reportingTimezone: "Europe/London",
      reportingCurrency: "GBP",
    };
    const answers = await Promise.all(
      Array.from({ length: 6 }, () =>
        person.command(tenancy.createOrganization, input, {
          idempotencyKey: "the-same-key-every-time",
        }),
      ),
    );
    expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
    expect((await me(person)).organizations).toHaveLength(1);
  });

  it("refuses an id that is in use, and opens nothing", async () => {
    const victim = await product.owner(newEmail());
    const attacker = await product.signedIn(newEmail());
    await refuses(
      attacker.command(tenancy.createOrganization, {
        organizationId: victim.organizationId,
        name: "Mine now",
        reportingTimezone: "Europe/London",
        reportingCurrency: "GBP",
      }),
      "VALIDATION_FAILED",
    );
    expect(await me(attacker)).toMatchObject({ organizations: [], active: null });
    expect((await victim.query(tenancy.organization, {})).name).toBe("Example Company");
  });

  it("changes the settings, and audits what changed", async () => {
    const owner = await product.owner(newEmail());
    await owner.command(tenancy.updateOrganization, {
      name: "Renamed",
      weekStart: "monday",
    });
    expect((await owner.query(tenancy.organization, {})).name).toBe("Renamed");
    const [row] = await sql<{ changes: unknown }>(
      `select changes from audit.audit_event
       where org_id = $1 and command = 'tenancy.updateOrganization'`,
      owner.organizationId,
    );
    expect(row?.changes).toEqual({ name: { from: "Example Company", to: "Renamed" } });
  });

  it("I-ID-7 and I-ID-8 are held by the database as well", async () => {
    const { organizationId } = await product.owner(newEmail());
    await expect(
      sql(
        `insert into tenancy.workspace (id, org_id, name, scheduling_timezone_default)
         values ($1, $2, 'Second', 'UTC')`,
        newUuid(),
        organizationId,
      ),
    ).rejects.toThrow("workspace_org_id_application_key");
    await expect(
      sql(
        `insert into tenancy.legal_entity
           (id, org_id, public_id, display_name, legal_name, default_currency, is_default)
         values ($1, $2, 'x', 'Second', 'Second', 'GBP', true)`,
        newUuid(),
        organizationId,
      ),
    ).rejects.toThrow("legal_entity_default");
    await expect(
      sql(
        "update tenancy.legal_entity set status = 'inactive' where org_id = $1",
        organizationId,
      ),
    ).rejects.toThrow("legal_entity_check");
  });
});
