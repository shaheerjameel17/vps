// Who is needed and who is booked (DOM-007).
import { z } from "zod";
import {
  atLeast,
  changeSomething,
  defineCommand,
  defineQuery,
  isWindow,
  pageFields,
  windowFields,
  windowMessage,
} from "./define";
import { projectStatuses } from "./delivery";
import {
  dateField,
  newId,
  publicId,
  reasonField,
  reference,
  versionField,
} from "./fields";

export const effortModes = ["minutes_per_day", "percent", "total_minutes"] as const;
export const priorities = ["none", "low", "medium", "high", "urgent"] as const;
export const overallocationPolicies = [
  "require_acknowledgement",
  "block",
  "warn",
] as const;

const effortFields = {
  ...windowFields,
  mode: z.enum(effortModes),
  /** Hundredths of a percent for "percent" (100 to 10,000), and minutes otherwise. */
  value: z.int().min(1).max(100_000_000),
};
const limits = {
  percent: [100, 10_000],
  minutes_per_day: [1, 1440],
  total_minutes: [1, 100_000_000],
} as const;
const isEffort = ({
  mode,
  value,
}: {
  mode: (typeof effortModes)[number];
  value: number;
}) => value >= limits[mode][0] && value <= limits[mode][1];
const effortMessage = "Use 1 to 100 percent, or 1 minute to 24 hours a day.";

/** Dates, mode and value always change together: each means something only with the others. */
const effortChange = z
  .strictObject(effortFields)
  .refine(isWindow, windowMessage)
  .refine(isEffort, effortMessage);

const notesField = z.string().trim().max(2000);
const demandResult = z.strictObject({ staffingDemandId: z.uuid() });
const staffingKeys = ["projectStaffing", "unfilledNeeds"] as const;

export const createStaffingDemand = defineCommand({
  name: "staffing.createStaffingDemand",
  summary: "Say which role a project needs, how much and when",
  scope: "organization",
  access: "staffing.demand.manage",
  input: z
    .strictObject({
      staffingDemandId: newId("staffingDemand"),
      projectId: reference("project"),
      roleId: reference("role"),
      ...effortFields,
      priority: z.enum(priorities).default("none"),
      notes: notesField.default(""),
    })
    .refine(isWindow, windowMessage)
    .refine(isEffort, effortMessage),
  result: demandResult,
  errors: ["WRONG_STATUS", "NO_CAPACITY_IN_RANGE"],
  invalidates: staffingKeys,
  optimistic: false,
});

export const updateStaffingDemand = defineCommand({
  name: "staffing.updateStaffingDemand",
  summary: "Change a staffing need",
  scope: "organization",
  access: "staffing.demand.manage",
  input: z
    .strictObject({
      staffingDemandId: reference("staffingDemand"),
      version: versionField,
      roleId: reference("role").optional(),
      effort: effortChange.optional(),
      priority: z.enum(priorities).optional(),
      notes: notesField.optional(),
    })
    .refine(atLeast(3), changeSomething),
  result: demandResult,
  errors: ["WRONG_STATUS", "NO_CAPACITY_IN_RANGE", "VERSION_CONFLICT"],
  invalidates: staffingKeys,
  optimistic: false,
});

export const cancelStaffingDemand = defineCommand({
  name: "staffing.cancelStaffingDemand",
  summary: "Withdraw a staffing need; allocations for it stay",
  scope: "organization",
  access: "staffing.demand.manage",
  input: z.strictObject({
    staffingDemandId: reference("staffingDemand"),
    version: versionField,
  }),
  result: demandResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: staffingKeys,
  optimistic: false,
});

/** Why it is all right that a person has more committed work than time (DOM-007 §7). */
const acknowledgementField = z.strictObject({ reason: reasonField });
const allocationResult = z.strictObject({ allocationId: z.uuid() });
const allocationKeys = [
  ...staffingKeys,
  "planner",
  "allocations",
  "allocationPreview",
  "projectConsequences",
  "project",
] as const;

export const allocateResource = defineCommand({
  name: "staffing.allocateResource",
  summary: "Reserve a part of a person's time for a project",
  scope: "organization",
  access: "staffing.allocation.manage",
  input: z
    .strictObject({
      allocationId: newId("allocation"),
      personId: reference("person"),
      projectId: reference("project"),
      /** The need that this fills, one of the same project. */
      staffingDemandId: reference("staffingDemand").nullable().default(null),
      ...effortFields,
      /** Without a value, as the project says. */
      isBillable: z.boolean().optional(),
      overallocationAck: acknowledgementField.optional(),
    })
    .refine(isWindow, windowMessage)
    .refine(isEffort, effortMessage),
  result: allocationResult,
  errors: ["OVERALLOCATION", "NO_CAPACITY_IN_RANGE", "WRONG_STATUS"],
  invalidates: allocationKeys,
  optimistic: true,
});

export const changeAllocation = defineCommand({
  name: "staffing.changeAllocation",
  summary: "Change the dates or the amount of an allocation, or the need it fills",
  scope: "organization",
  access: "staffing.allocation.manage",
  input: z
    .strictObject({
      allocationId: reference("allocation"),
      version: versionField,
      effort: effortChange.optional(),
      staffingDemandId: reference("staffingDemand").nullable().optional(),
      isBillable: z.boolean().optional(),
      overallocationAck: acknowledgementField.optional(),
    })
    .refine(atLeast(3), changeSomething),
  result: allocationResult,
  errors: ["OVERALLOCATION", "NO_CAPACITY_IN_RANGE", "WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: allocationKeys,
  optimistic: true,
});

export const endAllocation = defineCommand({
  name: "staffing.endAllocation",
  summary: "Let an allocation end earlier; what is planned until then stays",
  scope: "organization",
  access: "staffing.allocation.manage",
  input: z.strictObject({
    allocationId: reference("allocation"),
    version: versionField,
    lastDay: dateField,
  }),
  result: allocationResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: allocationKeys,
  optimistic: true,
});

export const deleteAllocation = defineCommand({
  name: "staffing.deleteAllocation",
  summary: "Remove an allocation that has not started",
  scope: "organization",
  access: "staffing.allocation.manage",
  input: z.strictObject({
    allocationId: reference("allocation"),
    version: versionField,
  }),
  result: allocationResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: allocationKeys,
  optimistic: true,
});

const effortView = {
  startDate: z.string(),
  endDate: z.string(),
  mode: z.enum(effortModes),
  value: z.int(),
};
const roleView = z.strictObject({ id: z.uuid(), name: z.string() });
const projectRef = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.enum(projectStatuses),
});
const personRef = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  fullName: z.string(),
});
const allocationView = z.strictObject({
  id: z.uuid(),
  ...effortView,
  /** All of its minutes, with the person's own days off taken into account. */
  minutes: z.int(),
  role: roleView.nullable(),
  staffingDemandId: z.uuid().nullable(),
  isBillable: z.boolean(),
  overallocationAck: z
    .strictObject({
      reason: z.string(),
      at: z.string(),
      by: z.string(),
      dates: z.array(z.string()),
    })
    .nullable(),
  version: z.int(),
});

/** Weeks start on the organization's first day of the week. */
export const plannerWeeks = 12;
const plannerWindow = {
  /** Any day of the first week. */
  startDate: dateField,
  weeks: z.coerce.number().int().min(1).max(plannerWeeks).default(plannerWeeks),
};
const minutesList = z.array(z.int());

export const planner = defineQuery({
  key: "planner",
  path: "/v1/planner",
  summary: "What people can work and what they are booked for, by day and week",
  scope: "organization",
  access: "staffing.view",
  input: z.strictObject({ ...pageFields, ...plannerWindow }),
  result: z.strictObject({
    /** The first day of every week. */
    weeks: z.array(z.string()),
    projects: z.array(projectRef),
    items: z.array(
      z.strictObject({
        person: personRef,
        role: roleView.nullable(),
        /** One number for each day from the first week's first day on. */
        days: z.strictObject({
          capacity: minutesList,
          committed: minutesList,
          tentative: minutesList,
          availability: minutesList,
        }),
        /** Days of the working pattern that a holiday or time off takes away entirely. */
        closedDays: z.array(
          z.strictObject({ date: z.string(), reason: z.enum(["holiday", "time_off"]) }),
        ),
        weeks: z.array(
          z.strictObject({
            capacity: z.int(),
            committed: z.int(),
            tentative: z.int(),
            availability: z.int(),
            /** The days with more committed work than time, and by how much. */
            overDays: z.array(z.strictObject({ date: z.string(), excess: z.int() })),
            /** Somebody gave a reason for every one of those days. */
            isAcknowledged: z.boolean(),
          }),
        ),
        allocations: z.array(
          z.strictObject({
            id: z.uuid(),
            projectId: z.uuid(),
            ...effortView,
            /** Its minutes in each week. */
            weeks: minutesList,
          }),
        ),
      }),
    ),
    nextCursor: z.string().nullable(),
  }),
});

export const unfilledNeeds = defineQuery({
  key: "unfilledNeeds",
  path: "/v1/planner/needs",
  summary: "What projects still need, by role and week",
  scope: "organization",
  access: "staffing.view",
  input: z.strictObject(plannerWindow),
  result: z.strictObject({
    weeks: z.array(z.string()),
    items: z.array(
      z.strictObject({
        role: roleView,
        committed: minutesList,
        tentative: minutesList,
        needs: z.array(
          z.strictObject({ id: z.uuid(), project: projectRef, ...effortView }),
        ),
      }),
    ),
  }),
});

export const projectStaffing = defineQuery({
  key: "projectStaffing",
  path: "/v1/projects/{publicId}/staffing",
  summary: "What a project needs, who fills it and what is still open",
  scope: "organization",
  access: "staffing.view",
  input: z.strictObject({ publicId: publicId("project") }),
  result: z.strictObject({
    needs: z.array(
      z.strictObject({
        id: z.uuid(),
        role: roleView,
        ...effortView,
        priority: z.enum(priorities),
        notes: z.string(),
        version: z.int(),
        demand: z.int(),
        covered: z.int(),
        unfilled: z.int(),
        /** The first and last day with something open. */
        unfilledFrom: z.string().nullable(),
        unfilledTo: z.string().nullable(),
      }),
    ),
    allocations: z.array(allocationView.extend({ person: personRef })),
  }),
});

export const allocations = defineQuery({
  key: "allocations",
  path: "/v1/people/{publicId}/allocations",
  summary: "What a person is booked for",
  scope: "organization",
  access: "staffing.view",
  input: z
    .strictObject({ publicId: publicId("person"), ...windowFields })
    .refine(isWindow, windowMessage),
  result: z.strictObject({
    items: z.array(allocationView.extend({ project: projectRef })),
    /** Stretches of days with more committed work than time. */
    over: z.array(
      z.strictObject({
        startDate: z.string(),
        endDate: z.string(),
        excess: z.int(),
        isAcknowledged: z.boolean(),
      }),
    ),
  }),
});

export const allocationPreview = defineQuery({
  key: "allocationPreview",
  path: "/v1/planner/preview",
  summary: "What an allocation would do to a person's days, before it is made",
  scope: "organization",
  access: "staffing.allocation.manage",
  input: z
    .strictObject({
      personId: reference("person"),
      projectId: reference("project"),
      /** The allocation that would change. */
      allocationId: reference("allocation").optional(),
      ...effortFields,
      value: z.coerce.number().pipe(effortFields.value),
    })
    .refine(isWindow, windowMessage)
    .refine(isEffort, effortMessage),
  result: z.strictObject({
    /** The same amount said in each way, as far as it can be; the total is in minutes. */
    amounts: z.strictObject({
      percent: z.int().nullable(),
      minutes_per_day: z.int().nullable(),
      total_minutes: z.int().nullable(),
    }),
    projects: z.array(projectRef),
    days: z.array(
      z.strictObject({
        date: z.string(),
        capacity: z.int(),
        closed: z.enum(["holiday", "time_off"]).nullable(),
        /** By project id, the new allocation apart as "new". */
        minutes: z.record(z.string(), z.int()),
      }),
    ),
    policy: z.enum(overallocationPolicies),
    conflicts: z.array(
      z.strictObject({
        date: z.string(),
        capacity: z.int(),
        committed: z.int(),
        excess: z.int(),
      }),
    ),
    /** Days that would be over if tentative work came through as well. */
    tentativeOver: z.array(z.string()),
  }),
});
