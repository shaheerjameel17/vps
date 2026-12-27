// What one company can reach of another, for every endpoint (DOM-009 §6, ENG-004 §4).
import { ApiError } from "@vps/api-client";
import { newUuid } from "@vps/server-platform/kernel";
import { endpoints, fieldsOf, referencesOf, sampleInput } from "@vps/test-kit";
import { tenancy } from "@vps/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./expect";
import {
  call,
  idIn,
  inOrganization,
  isNew,
  named,
  sample,
  startTenants,
  withReferences,
  type Tenants,
} from "./tenants";

/** The Owner who attacks gives the ownership away in one of these, so that one comes last. */
const ownerLast = withReferences.toSorted(
  (a, b) =>
    Number(a === tenancy.transferOwnership) - Number(b === tenancy.transferOwnership),
);

/**
 * Row-level security would hide a query that forgot its organization, and the other way
 * round. So the same requests run twice, in two files that run side by side: once with the
 * policies, and once with only the queries to protect.
 */
export function describeTwoCompanies(label: string, hasPolicies: boolean): void {
  describe(`ENG-004 §4 two companies ${label}`, () => {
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
        const { attacker, mine, theirs, own } = tenants;
        const valid = sampleInput(endpoint, idIn(mine, sample));
        const records = [
          ["person", mine.people],
          ...Object.entries(mine.records),
        ] as const;
        for (const { name, id } of referencesOf(endpoint)) {
          if (!id) continue;
          const otherKinds = [
            mine.workspaceId,
            mine.legalEntityId,
            own.membershipId,
            ...records.filter(([kind]) => kind !== id.object).map(([, [one]]) => one?.id),
          ];
          // One id at a time, so that an own parent never opens a foreign child (A5).
          const attempt = (value: unknown) =>
            refuses(call(attacker, endpoint, { ...valid, [name]: value }), "NOT_FOUND");
          const refused = await attempt(idIn(theirs, sample)(id));
          expect(refused.status).toBe(404);
          // The answer is the same as for a record that never existed.
          const unknown = {
            public: "0".repeat(17),
            key: "NONE-1",
            reference: newUuid(),
            new: newUuid(),
          }[id.use];
          const missing = await attempt(unknown);
          expect(refused.message).toBe(missing.message);
          expect(refused.details).toEqual(missing.details);
          if (id.use === "reference") {
            for (const other of otherKinds) await attempt(other);
          }
        }
      },
    );

    it.each(named(inOrganization))(
      "DOM-009-A1 %s refuses to work in a company that is not the active one",
      async (_name, endpoint) => {
        const { attacker, mine, theirs } = tenants;
        attacker.organizationId = theirs.id;
        await refuses(
          call(attacker, endpoint, sampleInput(endpoint, idIn(theirs, sample))),
          "ORGANIZATION_MISMATCH",
        );
        attacker.organizationId = mine.id;
      },
    );

    it("DOM-009-A1 no answer names anything of the other company", async () => {
      const { attacker, mine, theirs } = tenants;
      const named = [theirs, ...theirs.people]
        .filter((entry) => !("email" in entry) || entry.email !== "both@example.com")
        .flatMap((entry) => [
          entry.id,
          "publicId" in entry ? entry.publicId : entry.slug,
          "email" in entry ? entry.email : entry.name,
        ]);
      const records = Object.values(theirs.records).flat();
      const foreign = [
        ...named,
        ...records.flatMap(({ id, publicId }) => [id, publicId]),
      ];
      for (const endpoint of endpoints.filter(({ kind }) => kind === "query")) {
        const answer = JSON.stringify(
          await call(attacker, endpoint, sampleInput(endpoint, idIn(mine, sample))),
        );
        expect(foreign.filter((value) => answer.includes(value))).toEqual([]);
      }
    });

    it.each(named(endpoints.filter((endpoint) => fieldsOf(endpoint).some(isNew))))(
      "%s cannot take over the id of another company's record",
      async (_name, endpoint) => {
        const { attacker, mine, theirs } = tenants;
        const input = sampleInput(endpoint, (id, field) =>
          fieldsOf(endpoint).some((entry) => entry.name === field && isNew(entry))
            ? idIn(theirs, sample)({ ...id, use: "reference" })
            : idIn(mine, sample)(id),
        );
        await refuses(call(attacker, endpoint, input), "VALIDATION_FAILED");
      },
    );

    it("changed nothing in the other company", async () => {
      await tenants.product.settled();
      expect(await tenants.theirRows()).toEqual(before);
    });

    // Last, because these requests succeed and change things.
    it.each(named(ownerLast))(
      "%s does find an own record, so the refusals above mean something",
      async (_name, endpoint) => {
        const { attacker, mine } = tenants;
        // The first eight people have a part of their own, such as the attacker's. The last
        // becomes the next Owner, so nothing before that may end their membership.
        const last = mine.people.length - 1;
        const index =
          endpoint === tenancy.transferOwnership
            ? last
            : 8 + (ownerLast.indexOf(endpoint) % (last - 8));
        const attempt = call(
          attacker,
          endpoint,
          sampleInput(endpoint, idIn(mine, index)),
        );
        // A business rule (422) is an answer about a record that was found: a project in
        // another status, for example. So is a version that an earlier request here has
        // raised. "Not found" and "not allowed" are not.
        const problem = await attempt.then(
          () => undefined,
          (error: unknown) => (error instanceof ApiError ? error : { status: error }),
        );
        if (problem && "code" in problem && problem.code === "VERSION_CONFLICT") return;
        expect([undefined, 422]).toContain(problem?.status);
      },
    );
  });
}
