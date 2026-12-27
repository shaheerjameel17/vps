import {
  assignableRoles,
  capabilities,
  roles,
  type Capability,
  type Role,
} from "@vps/contracts";
import { describe, expect, it } from "vitest";
import type { Actor } from "../../kernel/public";
import { can, capabilitiesOf, holds, mayChangeRoles } from "../public";

const organizationId = "org-a";
const actorWith = (...held: Role[]): Actor => ({
  userId: "user",
  membership: { organizationId, personId: "me", roles: held, version: 1 },
});
const own = { organizationId, personId: "me", projectMemberIds: ["other"] };
const project = { organizationId, personId: "other", projectMemberIds: ["other", "me"] };
const other = { organizationId, personId: "other", projectMemberIds: ["other"] };

/** DOM-009 §4, typed over by hand for the three roles of S0: owner, admin, member. */
type Cell = "org" | "projects" | "own" | "-";
const matrix: Record<Capability, [Cell, Cell, Cell]> = {
  "tenancy.members.manage": ["org", "org", "-"],
  "tenancy.roles.assign": ["org", "org", "-"],
  "tenancy.entities.manage": ["org", "org", "-"],
  "people.directory.view": ["org", "org", "org"],
  "people.profile.edit": ["org", "org", "own"],
  "people.timeoff.request": ["own", "own", "own"],
  "people.timeoff.approve": ["org", "-", "-"],
  "clients.manage": ["org", "org", "-"],
  "delivery.project.create": ["org", "org", "-"],
  "delivery.project.manage": ["org", "org", "-"],
  "delivery.work.edit": ["org", "org", "projects"],
  "delivery.approval.record_client": ["org", "-", "-"],
  "delivery.changeorder.manage": ["org", "-", "-"],
  "staffing.demand.manage": ["org", "-", "-"],
  "staffing.allocation.manage": ["org", "-", "-"],
  "staffing.overallocate": ["org", "-", "-"],
  "staffing.view": ["org", "org", "own"],
  "time.entry.edit": ["own", "own", "own"],
  "time.timesheet.approve": ["org", "-", "-"],
  "economics.rate.bill.view": ["org", "-", "-"],
  "economics.rate.cost.view": ["org", "-", "-"],
  "economics.rate.manage": ["org", "-", "-"],
  "economics.budget.view": ["org", "-", "-"],
  "economics.project_financials.view": ["org", "-", "-"],
  "audit.view": ["org", "org", "-"],
};

describe("DOM-009 §4 capability matrix", () => {
  const cases = capabilities.flatMap((capability) =>
    assignableRoles.map((role, index) => ({
      capability,
      role,
      cell: matrix[capability][index] ?? "-",
    })),
  );
  it.each(cases)("$role: $capability is $cell", ({ capability, role, cell }) => {
    const actor = actorWith(role);
    expect(holds(actor, capability)).toBe(cell !== "-");
    expect({
      own: can(actor, capability, own),
      project: can(actor, capability, project),
      other: can(actor, capability, other),
    }).toEqual({
      own: cell === "org" || cell === "own",
      project: cell === "org" || cell === "projects",
      other: cell === "org",
    });
  });
});

describe("DOM-009 §5 rules", () => {
  it("denies everything without a membership or a role", () => {
    expect(capabilitiesOf({ userId: "user", membership: null })).toEqual([]);
    expect(capabilitiesOf(actorWith())).toEqual([]);
  });

  it("denies every role on a record of another organization", () => {
    for (const capability of capabilities) {
      const foreign = { ...own, organizationId: "org-b", projectMemberIds: ["me"] };
      expect(can(actorWith(...roles), capability, foreign)).toBe(false);
    }
  });

  it("adds several roles up", () => {
    const both = actorWith("admin", "member");
    expect(can(both, "people.profile.edit", other)).toBe(true);
    expect(can(both, "delivery.work.edit", other)).toBe(true);
    expect(can(both, "time.entry.edit", own)).toBe(true);
    expect(can(both, "economics.budget.view", own)).toBe(false);
  });

  it("gives a team-scoped role nothing while teams do not exist", () => {
    expect(can(actorWith("team_lead"), "people.profile.edit", other)).toBe(false);
  });
});

describe("tenancy.roles.assign: org (not Owner)", () => {
  it.each<[Role, Role[], Role[], boolean]>([
    ["owner", ["member"], ["owner"], true],
    ["owner", ["owner"], ["member"], true],
    ["admin", ["member"], ["admin"], true],
    ["admin", ["admin"], ["member"], true],
    ["admin", ["member"], ["owner"], false],
    ["admin", ["member"], ["owner", "member"], false],
    ["admin", ["owner"], ["member"], false],
    ["member", ["member"], ["admin"], false],
  ])("%s changing %j to %j: %s", (role, before, after, expected) => {
    expect(mayChangeRoles(actorWith(role), before, after)).toBe(expected);
  });
});
