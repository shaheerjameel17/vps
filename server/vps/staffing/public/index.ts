import { allocationCommands } from "../internal/allocations";
import { coverageQueries } from "../internal/coverage";
import {
  endAllocations,
  findConflicts,
  listProjectAllocations,
} from "../internal/ending";
import { needCommands } from "../internal/needs";
import { personQueries } from "../internal/person";
import { plannerQueries } from "../internal/planner";

export { findWorkAfter } from "../internal/ending";

export const staffingCommands = [...needCommands, ...allocationCommands];
export const staffingQueries = [...plannerQueries, ...coverageQueries, ...personQueries];

/** What the delivery module asks of staffing (DOM-010 §3). */
export const deliveryPorts = {
  listAllocations: listProjectAllocations,
  endAllocations,
  findConflicts,
};
