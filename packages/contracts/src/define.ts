import { z } from "zod";
import type { Capability } from "./access";
import type { ErrorCode } from "./errors";
import { dateField } from "./fields";

/**
 * Where a request runs. "organization": inside the session's active organization. "user": the
 * person has not chosen one yet, or is about to change it.
 */
export type Scope = "organization" | "user";

/**
 * Who may call it. A capability is checked against DOM-009 §4. "member" is any active member
 * and "signed-in" any signed-in person.
 */
export type Access = Capability | "member" | "signed-in";

export type CommandDefinition<
  Name extends string = string,
  Input extends z.ZodObject = z.ZodObject,
  Result extends z.ZodType = z.ZodType,
  RunsIn extends Scope = Scope,
> = {
  kind: "command";
  /** `{module}.{commandName}`, as in the URL (ARC-003 §4). */
  name: Name;
  summary: string;
  scope: RunsIn;
  access: Access;
  /** Always a strict object: an unknown field is refused (DOM-009 A6). */
  input: Input;
  result: Result;
  /** The business errors a caller should handle, besides the common ones. */
  errors: readonly ErrorCode[];
  /** Query keys that the client refetches afterwards. */
  invalidates: readonly QueryKey[];
  /** Whether the client may show the change before the server confirms it (ARC-002 §6). */
  optimistic: boolean;
};

export type QueryDefinition<
  Key extends QueryKey = QueryKey,
  Input extends z.ZodObject = z.ZodObject,
  Result extends z.ZodType = z.ZodType,
  RunsIn extends Scope = Scope,
> = {
  kind: "query";
  key: Key;
  /** `/v1/...`; a `{name}` part is a field of the input. The other fields go in the query. */
  path: `/v1/${string}`;
  summary: string;
  scope: RunsIn;
  access: Access;
  input: Input;
  result: Result;
};

/** The names used in query keys, below the organization (ARC-002 §5). */
export const queryKeys = [
  "me",
  "organization",
  "members",
  "people",
  "person",
  "capacity",
  "roles",
  "holidayCalendars",
  "clients",
  "client",
  "projects",
  "project",
  "projectConsequences",
  "projectStaffing",
  "planner",
  "unfilledNeeds",
  "allocations",
  "allocationPreview",
  "tasks",
  "task",
  "myTasks",
  "taskByKey",
] as const;
export type QueryKey = (typeof queryKeys)[number];

export function defineCommand<
  const Name extends `${string}.${string}`,
  Input extends z.ZodObject,
  Result extends z.ZodType,
  const RunsIn extends Scope,
>(
  definition: Omit<CommandDefinition<Name, Input, Result, RunsIn>, "kind">,
): CommandDefinition<Name, Input, Result, RunsIn> {
  return { kind: "command", ...definition };
}

export function defineQuery<
  const Key extends QueryKey,
  Input extends z.ZodObject,
  Result extends z.ZodType,
  const RunsIn extends Scope,
>(
  definition: Omit<QueryDefinition<Key, Input, Result, RunsIn>, "kind">,
): QueryDefinition<Key, Input, Result, RunsIn> {
  return { kind: "query", ...definition };
}

/** For an edit: the id and the version, and at least one field besides. */
export const atLeast = (count: number) => (input: Record<string, unknown>) =>
  Object.values(input).filter((value) => value !== undefined).length >= count;
export const changeSomething = "Change at least one field.";

/** The dates of a window, both ends included; at most a year and a day, so one answer stays small. */
export const windowFields = { startDate: dateField, endDate: dateField };
export function isWindow(input: { startDate: string; endDate: string }): boolean {
  const days = (Date.parse(input.endDate) - Date.parse(input.startDate)) / 86_400_000;
  return days >= 0 && days <= 366;
}
export const windowMessage = "Choose a range of one day to one year.";

/** Rows of a list: 100 at a time unless asked otherwise, never more than 500 (ARC-003 §5). */
export const pageFields = {
  limit: z.coerce.number().int().min(1).max(500).default(100),
  /** The `nextCursor` of the page before. Opaque: only the server reads it. */
  cursor: z.string().max(1000).optional(),
};

/** A sort is one of the listed fields; a leading "-" reverses it. The first is the default. */
export function sortField<const Field extends string>(
  fields: readonly [Field, ...Field[]],
) {
  const options = fields.flatMap((field) => [field, `-${field}`] as const);
  // The compiler cannot tell that one of the fields is one of the options.
  return z.enum(options as [Field | `-${Field}`]).default(fields[0] as never);
}

export function page<Item extends z.ZodType>(item: Item) {
  return z.strictObject({ items: z.array(item), nextCursor: z.string().nullable() });
}

/** Dated work that a change of a person or a project touches. */
export const affectedWork = z.strictObject({
  kind: z.enum(["allocation", "task"]),
  id: z.uuid(),
  /** What tells it apart where it is listed: the project, the person or the task. */
  label: z.string(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
});
export type AffectedWork = z.infer<typeof affectedWork>;

export const warningSchema = z.strictObject({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()),
});

/** What every command answers with (ARC-003 §4, step 7). */
export function commandResponse<Result extends z.ZodType>(result: Result) {
  return z.strictObject({
    result,
    /** The new version of each changed record that carries one, by record id. */
    versions: z.record(z.string(), z.int()),
    warnings: z.array(warningSchema),
    invalidates: z.array(z.enum(queryKeys)),
  });
}
export type CommandResponse<Result> = {
  result: Result;
  versions: Record<string, number>;
  warnings: z.infer<typeof warningSchema>[];
  invalidates: QueryKey[];
};

export const idempotencyKeyField = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);
