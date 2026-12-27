// Reads the command and query definitions, so that a suite covers an endpoint the day it is
// added (DOM-009 §6).
import {
  commands,
  idFields,
  queries,
  type CommandDefinition,
  type ObjectType,
  type QueryDefinition,
} from "@vps/contracts";
import { z } from "zod";

export type Endpoint = CommandDefinition | QueryDefinition;
export const endpoints: readonly Endpoint[] = [...commands, ...queries];

export const endpointName = (endpoint: Endpoint) =>
  endpoint.kind === "command" ? endpoint.name : endpoint.path;

type Field = {
  name: string;
  schema: z.ZodType;
  isOptional: boolean;
  id: { object: ObjectType; use: "reference" | "new" | "public" | "key" } | undefined;
};

export function fieldsOf({ input }: Endpoint): Field[] {
  return Object.entries(input.shape as Record<string, z.ZodType>).map(
    ([name, schema]) => ({
      name,
      schema,
      isOptional: schema.safeParse(undefined).success,
      id: idFields.get(unwrap(schema)),
    }),
  );
}

/** The fields that point at a record that exists. */
export const referencesOf = (endpoint: Endpoint) =>
  fieldsOf(endpoint).filter(({ id }) => id !== undefined && id.use !== "new");

function unwrap(schema: z.ZodType): z.ZodType {
  let inner = schema;
  while (
    inner instanceof z.ZodOptional ||
    inner instanceof z.ZodNullable ||
    inner instanceof z.ZodDefault
  ) {
    inner = inner.unwrap() as z.ZodType;
  }
  return inner;
}

const candidates: readonly unknown[] = [
  "Example",
  "someone.new@example.com",
  "2026-01-05",
  "GBP",
  "UTC",
  "x".repeat(43),
  ["member"],
  [480, 480, 480, 480, 480, 0, 0],
  1,
  true,
  { reason: "Example" },
  {
    startDate: "2027-01-05",
    endDate: "2027-01-05",
    mode: "minutes_per_day",
    value: 1,
  },
];

/**
 * A valid input. The caller supplies the ids; every other value is the first of the
 * candidates that the field accepts. A command gets its optional fields too, and a query
 * only what it needs.
 */
export function sampleInput(
  endpoint: Endpoint,
  idFor: (id: NonNullable<Field["id"]>, field: string) => string,
): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const { name, schema, isOptional, id } of fieldsOf(endpoint)) {
    if (isOptional && endpoint.kind === "query") continue;
    if (id) {
      input[name] = idFor(id, name);
      continue;
    }
    const inner = unwrap(schema);
    const values = inner instanceof z.ZodEnum ? inner.options : candidates;
    const value = values.find((candidate) => schema.safeParse(candidate).success);
    if (value === undefined) {
      throw new Error(
        `Add a value for "${name}" of ${endpointName(endpoint)} to the candidates in test-kit.`,
      );
    }
    input[name] = value;
  }
  endpoint.input.parse(input);
  return input;
}
