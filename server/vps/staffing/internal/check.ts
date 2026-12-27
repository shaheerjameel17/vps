// Would this person have more work than time? (DOM-007 §7, I-STF-1)
import { staffing } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import { AppError, type MemberActor, type UnitOfWork } from "@vps/server-platform/kernel";
import {
  conflictsIn,
  hasCapacity,
  projectCategory,
  tentativeOverloadIn,
  type BusinessDate,
  type ConflictDay,
  type Effort,
} from "@vps/domain";
import { sql } from "kysely";
import {
  listAllocations,
  loadOf,
  minutesOf,
  type Acknowledgement,
  type AllocationRow,
  type PersonLoad,
} from "./load";
import type { Tables } from "./tables";

export type Policy = (typeof staffing.overallocationPolicies)[number];

/** The id of the allocation being looked at, among the ones that exist. */
export const proposedId = "new";

export type Assessment = PersonLoad & {
  hasCapacity: boolean;
  /** Days of the allocation with more committed work than time. */
  conflicts: ConflictDay[];
  /** Days that only tentative work pushes over. */
  tentativeOver: BusinessDate[];
};

/**
 * The person's days with the allocation as it would be. A command calls this only after it
 * has locked the person's resource profile, so that nobody else can add work in between.
 */
export async function assess(
  unitOfWork: UnitOfWork,
  proposal: {
    personId: string;
    effort: Effort;
    project: AllocationRow["project"];
    /** The allocation that this one replaces. */
    replaces?: string | undefined;
    /** What the person has on the same dates, when the caller has read it already. */
    others?: AllocationRow[] | undefined;
  },
): Promise<Assessment> {
  const { personId, effort, project, replaces } = proposal;
  const { startDate, endDate } = effort;
  const others =
    proposal.others ??
    (await listAllocations(unitOfWork, {
      personIds: [personId],
      dates: { startDate, endDate },
    }));
  const proposed: AllocationRow = {
    ...effort,
    id: proposedId,
    personId,
    project,
    demandId: null,
    roleId: null,
    roleName: null,
    isBillable: false,
    overallocationAck: null,
    acknowledgedBy: null,
    version: 1,
  };
  const loads = await loadOf(unitOfWork, {
    personIds: [personId],
    startDate,
    endDate,
    allocations: [...others.filter(({ id }) => id !== replaces), proposed],
  });
  const load = loads.get(personId);
  const own = load?.work.find(({ id }) => id === proposedId)?.load;
  if (!load || !own) throw new Error("The proposed allocation got lost.");
  const touched = load.days.filter(({ date }) => (own[date] ?? 0) > 0);
  const isCommitted = projectCategory(project.status) === "committed";
  return {
    ...load,
    hasCapacity: hasCapacity(effort, minutesOf(load.capacity)),
    // Work that may not come is never refused (DOM-007 §13).
    conflicts: isCommitted ? conflictsIn(touched) : [],
    tentativeOver: tentativeOverloadIn(touched),
  };
}

const defaultPolicy: Policy = "require_acknowledgement";
/** The organization's own rule, to select along with something else. */
export const policyOf = ({ organizationId }: UnitOfWork) =>
  sql<Policy>`coalesce((
    select overallocation_policy from staffing.settings
    where org_id = ${organizationId}), ${defaultPolicy})`;

export async function overallocationPolicy(unitOfWork: UnitOfWork): Promise<Policy> {
  const { rows } = await sql<{ policy: Policy }>`
    select ${policyOf(unitOfWork)} as policy`.execute(unitOfWork.tables<Tables>());
  return rows[0]?.policy ?? defaultPolicy;
}

/** Lets the allocation through, with what to record and to warn about, or refuses it. */
export async function settle(
  context: {
    unitOfWork: UnitOfWork;
    actor: MemberActor;
    now: Date;
    /** When the caller has read it already. */
    policy?: Policy;
  },
  { hasCapacity: isPossible, conflicts, tentativeOver }: Assessment,
  reason: string | undefined,
) {
  const { unitOfWork, actor, now } = context;
  if (!isPossible) throw new AppError("NO_CAPACITY_IN_RANGE");
  const warnings =
    tentativeOver.length > 0
      ? [
          {
            code: "TENTATIVE_OVERLOAD",
            message: "With tentative work, some days would be over capacity.",
            details: { dates: tentativeOver },
          },
        ]
      : [];
  if (conflicts.length === 0) return { overallocationAck: null, warnings };
  const policy = context.policy ?? (await overallocationPolicy(unitOfWork));
  const details = { policy, days: conflicts };
  if (policy === "warn") {
    const message = "Some days are over capacity.";
    return {
      overallocationAck: null,
      warnings: [{ code: "OVERALLOCATION", message, details }, ...warnings],
    };
  }
  if (policy === "block" || reason === undefined) {
    throw new AppError("OVERALLOCATION", details);
  }
  const { organizationId } = unitOfWork;
  if (!can(actor, "staffing.overallocate", { organizationId })) {
    throw new AppError("FORBIDDEN");
  }
  const overallocationAck: Acknowledgement = {
    by: actor.membership.personId,
    at: now.toISOString(),
    reason,
    conflictingDates: conflicts.map(({ date }) => date),
  };
  return { overallocationAck, warnings };
}
