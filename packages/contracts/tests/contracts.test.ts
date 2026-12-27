import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { commands, idFields, queries, queryKeys, tenancy } from "../src";

type Leaf = { path: string; schema: z.ZodType };

/** Every scalar of a schema, seen through optional, nullable, default, pipe and array. */
function leaves(schema: z.ZodType, path = ""): Leaf[] {
  if (idFields.has(schema)) return [{ path, schema }];
  const def = schema.def as unknown as Record<string, unknown> & { type: string };
  if (def.type === "object") {
    return Object.entries(def.shape as Record<string, z.ZodType>).flatMap(
      ([key, value]) => leaves(value, path ? `${path}.${key}` : key),
    );
  }
  const inner = def.innerType ?? def.element ?? def.out;
  return inner ? leaves(inner as z.ZodType, path) : [{ path, schema }];
}

const all = [...commands, ...queries];
const label = (entry: (typeof all)[number]) =>
  entry.kind === "command" ? entry.name : entry.path;

describe("ARC-003 §6 contracts", () => {
  it("registers every definition once", () => {
    expect(commands.length).toBe(54);
    expect(queries.length).toBe(22);
    expect(new Set(all.map(label)).size).toBe(all.length);
  });

  it.each(all.map((entry) => [label(entry), entry] as const))(
    "DOM-009-A6 %s refuses an unknown field",
    (_, entry) => {
      const issues =
        entry.input.safeParse({ org_id: "x", role: "owner" }).error?.issues ?? [];
      const unknown = issues.find((issue) => issue.code === "unrecognized_keys");
      expect(unknown).toMatchObject({ keys: ["org_id", "role"] });
    },
  );

  it.each(all.map((entry) => [label(entry), entry] as const))(
    "%s says what each of its ids points at",
    (_, entry) => {
      const plain = leaves(entry.input).filter(
        ({ path, schema }) =>
          !idFields.has(schema) &&
          (/(^|\.)(id|.*Id)$/.test(path) ||
            (schema.def as { format?: string }).format === "uuid"),
      );
      expect(plain).toEqual([]);
    },
  );

  it("fills every path part from the input", () => {
    for (const query of queries) {
      const names = [...query.path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
      for (const name of names) expect(query.input.shape).toHaveProperty(String(name));
    }
  });

  it("invalidates only query keys that exist", () => {
    const used = new Set(queries.map((query) => query.key));
    expect([...used].sort()).toEqual([...queryKeys].sort());
  });

  it("orders lists by a listed field and limits the page to 500 rows", () => {
    expect(tenancy.members.input.parse({})).toEqual({ limit: 100, sort: "fullName" });
    expect(tenancy.members.input.safeParse({ limit: "501" }).success).toBe(false);
    expect(tenancy.members.input.safeParse({ sort: "email" }).success).toBe(false);
  });
});
