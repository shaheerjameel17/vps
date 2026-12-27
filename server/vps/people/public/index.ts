import { capacityQueries } from "../internal/capacity";
import { directoryQueries } from "../internal/directory";
import { holidayCommands, holidayQueries } from "../internal/holidays";
import { roleCommands, roleQueries } from "../internal/roles";
import { timeOffCommands } from "../internal/time-off";
import { workingPatternCommands } from "../internal/working-patterns";

export { capacityOf, standardCapacity } from "../internal/capacity";
export { lockResources } from "../internal/profiles";
export { requireRole } from "../internal/roles";

export const peopleCommands = [
  ...roleCommands,
  ...workingPatternCommands,
  ...holidayCommands,
  ...timeOffCommands,
];
export const peopleQueries = [
  ...directoryQueries,
  ...capacityQueries,
  ...roleQueries,
  ...holidayQueries,
];
