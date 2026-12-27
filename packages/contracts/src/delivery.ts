// Projects, from work that may come to work that is done (DOM-003 §3, DOM-005 §2).
import { z } from "zod";
import { colleague } from "./colleague";
import {
  affectedWork,
  atLeast,
  changeSomething,
  defineCommand,
  defineQuery,
  page,
  pageFields,
  sortField,
} from "./define";
import {
  codeField,
  currencyField,
  dateField,
  nameField,
  newId,
  publicId,
  reasonField,
  reference,
  timeZoneField,
  versionField,
} from "./fields";

export const projectTypes = ["client", "internal"] as const;
export const projectStatuses = [
  "tentative",
  "confirmed",
  "active",
  "on_hold",
  "completed",
  "cancelled",
] as const;
export const billingModels = [
  "fixed_fee",
  "time_and_materials",
  "retainer",
  "dedicated_team",
  "non_billable",
] as const;

/** Percent. Only a tentative project has one that counts (I-PRJ-1). */
const probabilityField = z.int().min(0).max(100);
const endsAfterStart = (input: { startDate?: string; endDate?: string }) =>
  input.startDate === undefined ||
  input.endDate === undefined ||
  input.startDate <= input.endDate;
const endsAfterStartMessage = "The end cannot be before the start.";

const projectResult = z.strictObject({ projectId: z.uuid() });
export * from "./tasks";

const projectKeys = ["projects", "project", "projectConsequences"] as const;
/** A status decides whether allocations count (DOM-007 §5). */
const statusKeys = [
  ...projectKeys,
  "clients",
  "client",
  "projectStaffing",
  "planner",
  "unfilledNeeds",
  "allocations",
  "tasks",
  "task",
  "myTasks",
] as const;

/** What a project may change of itself. The type and the code never change. */
const projectFields = {
  name: nameField,
  billingModel: z.enum(billingModels),
  startDate: dateField,
  endDate: dateField,
  timeZone: timeZoneField,
  projectManagerId: reference("person"),
  currency: currencyField,
  /** Rounds of changes that are included; `null` where nobody counts them. */
  defaultRevisionAllowance: z.int().min(0).max(100).nullable(),
  defaultBillable: z.boolean(),
};

export const createProject = defineCommand({
  name: "delivery.createProject",
  summary: "Add a project: work that may come, or work that was won",
  scope: "organization",
  access: "delivery.project.create",
  input: z
    .strictObject({
      projectId: newId("project"),
      /** The numbers of tasks start with it, so it stays (DOM-004 §3). */
      code: codeField,
      name: projectFields.name,
      type: z.enum(projectTypes),
      clientId: reference("client").nullable().default(null),
      status: z.enum(["tentative", "confirmed"]),
      probability: probabilityField.optional(),
      billingModel: projectFields.billingModel.optional(),
      startDate: projectFields.startDate,
      endDate: projectFields.endDate,
      /** Without these, the client's; for an internal project the workspace's. */
      timeZone: projectFields.timeZone.optional(),
      currency: projectFields.currency.optional(),
      /** Without one, whoever adds the project. */
      projectManagerId: projectFields.projectManagerId.optional(),
      defaultRevisionAllowance: projectFields.defaultRevisionAllowance.default(null),
      defaultBillable: projectFields.defaultBillable.optional(),
    })
    .refine(endsAfterStart, endsAfterStartMessage),
  result: projectResult.extend({ publicId: z.string() }),
  errors: ["CODE_IN_USE", "PROBABILITY_REQUIRED", "WRONG_STATUS"],
  invalidates: [...projectKeys, "clients", "client"],
  optimistic: false,
});

export const updateProject = defineCommand({
  name: "delivery.updateProject",
  summary: "Change a project, and hear what falls outside its new dates",
  scope: "organization",
  access: "delivery.project.manage",
  input: z
    .strictObject({
      projectId: reference("project"),
      version: versionField,
      ...z.object(projectFields).partial().shape,
      clientId: reference("client").optional(),
      probability: probabilityField.optional(),
    })
    .refine(atLeast(3), changeSomething)
    .refine(endsAfterStart, endsAfterStartMessage),
  result: projectResult.extend({
    /** Work outside the new dates. Nothing of it was changed (I-PRJ-3). */
    outside: z.array(affectedWork),
  }),
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: statusKeys,
  optimistic: false,
});

/** A person with more committed work than time, once a project counts as committed. */
const conflict = z.strictObject({
  personId: z.uuid(),
  fullName: z.string(),
  days: z.array(
    z.strictObject({
      date: z.string(),
      capacity: z.int(),
      committed: z.int(),
      excess: z.int(),
    }),
  ),
});
export type ProjectConflict = z.infer<typeof conflict>;

const step = { projectId: reference("project"), version: versionField };
const stepErrors = ["WRONG_STATUS", "VERSION_CONFLICT"] as const;

export const confirmProject = defineCommand({
  name: "delivery.confirmProject",
  summary: "Count a tentative project as won; its allocations become committed",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject(step),
  result: projectResult.extend({
    /** Reported, never blocked (DOM-007 §7). */
    conflicts: z.array(conflict),
  }),
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

export const startProject = defineCommand({
  name: "delivery.startProject",
  summary: "Start a confirmed project",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject(step),
  result: projectResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

export const holdProject = defineCommand({
  name: "delivery.holdProject",
  summary: "Pause an active project; its allocations stay",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject({ ...step, reason: reasonField }),
  result: projectResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

export const resumeProject = defineCommand({
  name: "delivery.resumeProject",
  summary: "Go on with a paused project",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject(step),
  result: projectResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

/** The allocations as they were before they ended. */
const closedResult = projectResult.extend({
  ended: z.array(affectedWork),
  /** How many open tasks were cancelled with the project. */
  cancelledTasks: z.int(),
});

export const completeProject = defineCommand({
  name: "delivery.completeProject",
  summary: "Finish a project; its allocations end today",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject(step),
  result: closedResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

export const cancelProject = defineCommand({
  name: "delivery.cancelProject",
  summary: "Give up a project; its allocations end today, its open tasks are cancelled",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject({ ...step, reason: reasonField }),
  result: closedResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

export const reopenProject = defineCommand({
  name: "delivery.reopenProject",
  summary: "Go on with a completed project",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject({ ...step, reason: reasonField }),
  result: projectResult,
  errors: stepErrors,
  invalidates: statusKeys,
  optimistic: false,
});

const memberInput = z.strictObject({
  projectId: reference("project"),
  personId: reference("person"),
});

export const addProjectMember = defineCommand({
  name: "delivery.addProjectMember",
  summary: "Let a person see and work on a project",
  scope: "organization",
  access: "delivery.project.manage",
  input: memberInput,
  result: projectResult,
  errors: [],
  invalidates: ["project"],
  optimistic: false,
});

export const removeProjectMember = defineCommand({
  name: "delivery.removeProjectMember",
  summary: "Take a person off a project",
  scope: "organization",
  access: "delivery.project.manage",
  input: memberInput,
  result: projectResult,
  errors: [],
  invalidates: ["project"],
  optimistic: false,
});

const projectView = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(projectTypes),
  status: z.enum(projectStatuses),
  /** Only while tentative. */
  probability: z.int().nullable(),
  billingModel: z.enum(billingModels),
  startDate: z.string(),
  endDate: z.string(),
  /** The client's page opens for whoever has its id here. */
  client: z
    .strictObject({
      name: z.string(),
      id: z.uuid().optional(),
      publicId: z.string().optional(),
    })
    .nullable(),
  projectManager: colleague,
  version: z.int(),
});

export const projects = defineQuery({
  key: "projects",
  path: "/v1/projects",
  summary: "The projects that one may see",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({
    ...pageFields,
    sort: sortField(["name", "code", "startDate", "endDate"]),
    status: z.enum(projectStatuses).optional(),
    /** "closed" is completed or cancelled. */
    category: z.enum(["open", "closed"]).optional(),
    clientId: reference("client").optional(),
  }),
  result: page(projectView),
});

export const project = defineQuery({
  key: "project",
  path: "/v1/projects/{publicId}",
  summary: "One project, by the id in the URL",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({ publicId: publicId("project") }),
  result: projectView.extend({
    timeZone: z.string(),
    currency: z.string(),
    defaultRevisionAllowance: z.int().nullable(),
    defaultBillable: z.boolean(),
    /** Why the project was paused, cancelled or reopened, if that came last. */
    statusReason: z.string().nullable(),
    members: z.array(colleague),
    /** Today where the project runs (DOM-006 §3). */
    today: z.string(),
  }),
});

export const projectConsequences = defineQuery({
  key: "projectConsequences",
  path: "/v1/projects/{publicId}/consequences",
  summary: "What confirming or closing a project would do",
  scope: "organization",
  access: "delivery.project.manage",
  input: z.strictObject({ publicId: publicId("project") }),
  result: z.strictObject({
    /** Who would have too much work if the project were confirmed. */
    conflicts: z.array(conflict),
    /** The allocations that would end today if it were completed or cancelled. */
    ending: z.array(affectedWork),
    /** Cancelled with the project; they stay as they are when it is completed. */
    openTasks: z.int(),
  }),
});
