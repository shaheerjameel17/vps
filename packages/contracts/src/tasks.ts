// Tasks: the work on a project (DOM-004 §3, DOM-005 §4). Part of the delivery module.
import { z } from "zod";
import { colleague } from "./colleague";
import {
  atLeast,
  changeSomething,
  defineCommand,
  defineQuery,
  page,
  pageFields,
  sortField,
} from "./define";
import { dateField, newId, publicId, reference, taskKey, versionField } from "./fields";

export const taskStatuses = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "cancelled",
] as const;
export const taskPriorities = ["none", "low", "medium", "high", "urgent"] as const;

const taskFields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(20_000),
  startDate: dateField.nullable(),
  dueDate: dateField.nullable(),
  /** Minutes; `null` when nobody has estimated it, which is not the same as none. */
  estimateMinutes: z.int().min(0).max(1_000_000).nullable(),
  priority: z.enum(taskPriorities),
};
const isInOrder = (input: { startDate?: string | null; dueDate?: string | null }) =>
  !input.startDate || !input.dueDate || input.startDate <= input.dueDate;
const orderMessage = "The due date cannot be before the start.";

const taskKeys = ["tasks", "task", "myTasks"] as const;
const taskResult = z.strictObject({ taskId: z.uuid() });
const oneTask = { taskId: reference("task"), version: versionField };
const taskErrors = ["WRONG_STATUS", "VERSION_CONFLICT"] as const;

export const createTask = defineCommand({
  name: "delivery.createTask",
  summary: "Add a task to a project",
  scope: "organization",
  access: "delivery.work.edit",
  input: z
    .strictObject({
      taskId: newId("task"),
      projectId: reference("project"),
      title: taskFields.title,
      description: taskFields.description.default(""),
      status: z.enum(taskStatuses).exclude(["cancelled"]).default("todo"),
      assigneeId: reference("person").nullable().default(null),
      startDate: taskFields.startDate.default(null),
      dueDate: taskFields.dueDate.default(null),
      estimateMinutes: taskFields.estimateMinutes.default(null),
      priority: taskFields.priority.default("none"),
    })
    .refine(isInOrder, orderMessage),
  result: taskResult.extend({ publicId: z.string(), key: z.string() }),
  errors: ["WRONG_STATUS"],
  invalidates: ["tasks", "myTasks", "project"],
  optimistic: false,
});

export const updateTask = defineCommand({
  name: "delivery.updateTask",
  summary: "Change what a task says",
  scope: "organization",
  access: "delivery.work.edit",
  input: z
    .strictObject({ ...oneTask, ...z.object(taskFields).partial().shape })
    .refine(atLeast(3), changeSomething)
    .refine(isInOrder, orderMessage),
  result: taskResult,
  errors: taskErrors,
  invalidates: taskKeys,
  optimistic: true,
});

export const assignTask = defineCommand({
  name: "delivery.assignTask",
  summary: "Give a task to one person, or to nobody",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({ ...oneTask, assigneeId: reference("person").nullable() }),
  result: taskResult,
  errors: taskErrors,
  invalidates: [...taskKeys, "project"],
  optimistic: true,
});

export const changeTaskStatus = defineCommand({
  name: "delivery.changeTaskStatus",
  summary: "Move a task on, or complete it",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({ ...oneTask, status: z.enum(taskStatuses) }),
  result: taskResult,
  errors: taskErrors,
  invalidates: taskKeys,
  optimistic: true,
});

export const deleteTask = defineCommand({
  name: "delivery.deleteTask",
  summary: "Delete a task; it can be restored for 30 days",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject(oneTask),
  result: taskResult,
  errors: taskErrors,
  invalidates: taskKeys,
  optimistic: false,
});

export const restoreTask = defineCommand({
  name: "delivery.restoreTask",
  summary: "Bring back a deleted or cancelled task",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject(oneTask),
  result: taskResult,
  errors: taskErrors,
  invalidates: taskKeys,
  optimistic: false,
});

const taskRow = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  key: z.string(),
  title: z.string(),
  status: z.enum(taskStatuses),
  priority: z.enum(taskPriorities),
  assignee: colleague.nullable(),
  startDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  estimateMinutes: z.int().nullable(),
  /** Past its due date where the project runs, and still open (DOM-006 §3). */
  isOverdue: z.boolean(),
  /** Whether whoever asks may change it. */
  canEdit: z.boolean(),
  project: z.strictObject({
    id: z.uuid(),
    publicId: z.string(),
    code: z.string(),
    name: z.string(),
  }),
  version: z.int(),
});

export const tasks = defineQuery({
  key: "tasks",
  path: "/v1/projects/{publicId}/tasks",
  summary: "The tasks of a project",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({
    publicId: publicId("project"),
    ...pageFields,
    sort: sortField(["number", "title", "status", "priority", "dueDate"]),
    status: z.enum(taskStatuses).optional(),
    /** "closed" is done or cancelled. */
    category: z.enum(["open", "closed"]).optional(),
    priority: z.enum(taskPriorities).optional(),
    assignee: z.enum(["me", "nobody"]).optional(),
    assigneeId: reference("person").optional(),
  }),
  result: page(taskRow),
});

export const task = defineQuery({
  key: "task",
  path: "/v1/tasks/{publicId}",
  summary: "One task, by the id in the URL",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({ publicId: publicId("task") }),
  result: taskRow.extend({ description: z.string() }),
});

export const myTasks = defineQuery({
  key: "myTasks",
  path: "/v1/my/tasks",
  summary: "The open tasks of whoever asks, the ones that are due first on top",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject(pageFields),
  result: page(taskRow),
});

export const taskByKey = defineQuery({
  key: "taskByKey",
  path: "/v1/keys/{key}",
  summary: "Where the task with this key is",
  scope: "organization",
  access: "delivery.work.edit",
  input: z.strictObject({ key: taskKey }),
  result: z.strictObject({ publicId: z.string() }),
});
