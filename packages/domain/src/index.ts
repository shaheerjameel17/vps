// The calculations of the product: pure functions over plain values. No database, network,
// clock or React, so that the server and its tests get the same numbers everywhere.
export {
  addDays,
  dateIn,
  daysBetween,
  eachDate,
  isOverdue,
  weekdayOf,
  weekStartOf,
  type BusinessDate,
  type DailyMinutes,
  type Minutes,
} from "./dates";
export {
  capacityDays,
  capacitySeries,
  standardCalendar,
  type CapacityDay,
  type Holiday,
  type StandardDay,
  type TimeOffSpan,
  type WeekMinutes,
  type WorkCalendar,
  type WorkingPattern,
} from "./capacity";
export {
  dailyLoad,
  endingOn,
  hasCapacity,
  within,
  type Effort,
  type EffortMode,
} from "./load";
export {
  conflictsIn,
  dailyMeasures,
  measuresOf,
  projectCategory,
  tentativeOverloadIn,
  utilization,
  type AllocatedWork,
  type ConflictDay,
  type DayMeasures,
  type ProjectCategory,
  type ProjectStatus,
  type Utilization,
} from "./measures";
export { needCoverage, type NeedCoverage, type NeedCoverageDay } from "./coverage";
export { convertEffort, type Conversion } from "./convert";
export {
  needsFromEstimates,
  type BookedEffort,
  type EstimatedWork,
  type NeedProposal,
  type NeedProposals,
} from "./needs";
