import type { AffectedWork, delivery } from "@vps/contracts";
import type { UnitOfWork } from "@vps/server-platform/kernel";
import type { z } from "zod";

export type ProjectConflicts = z.output<
  typeof delivery.confirmProject.result
>["conflicts"];

/** What the staffing module supplies, because this one may not import it (it is the other way). */
export type DeliveryPorts = {
  /** The allocations on a project that reach past a day, or all of them. */
  listAllocations: (
    unitOfWork: UnitOfWork,
    projectId: string,
    after?: string,
  ) => Promise<AffectedWork[]>;
  /** Ends them on that day, and says what they were. The caller holds the project's lock. */
  endAllocations: (
    unitOfWork: UnitOfWork,
    projectId: string,
    lastDay: string,
  ) => Promise<AffectedWork[]>;
  /**
   * Who has more work than time on the project's days, with the project as committed. A
   * command that holds the project's lock has the people locked too; a query must not.
   */
  findConflicts: (
    unitOfWork: UnitOfWork,
    projectId: string,
    options: { lock: boolean },
  ) => Promise<ProjectConflicts>;
};
