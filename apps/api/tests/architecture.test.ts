// PLT-160: every command and query has a schema, a capability, a handler and a test.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { capabilities, commands, modules, queries } from "@vps/contracts";
import { describe, expect, it } from "vitest";
import { moduleCommands, moduleQueries } from "../src/modules";

const tests = [...readdirSync(import.meta.dirname), "support/work.ts"]
  .filter((name) => name.endsWith(".ts") && name !== "architecture.test.ts")
  .map((name) => readFileSync(join(import.meta.dirname, name), "utf8"))
  .join("\n");

describe("ARC-003 the contracts and the handlers", () => {
  it("match one to one", () => {
    expect(moduleCommands.map(({ definition }) => definition).sort(byName)).toEqual(
      [...commands].sort(byName),
    );
    expect(moduleQueries.map(({ definition }) => definition).sort(byName)).toEqual(
      [...queries].sort(byName),
    );
  });

  it.each([...commands, ...queries])(
    "$name$key names who may use it and is tested",
    (entry) => {
      expect([...capabilities, "member", "signed-in"]).toContain(entry.access);
      // "Signed in" is enough only before an organization is active.
      if (entry.access === "signed-in") expect(entry.scope).toBe("user");
      const places = Object.entries(modules).flatMap(([module, definitions]) =>
        Object.entries(definitions)
          .filter(([, definition]) => definition === entry)
          .map(([name]) => `${module}.${name}`),
      );
      expect(places).toHaveLength(1);
      if (entry.kind === "command") expect(places).toEqual([entry.name]);
      expect(tests).toMatch(new RegExp(`\\b${places[0]}\\b`));
    },
  );
});

function byName(
  a: { name: string } | { key: string },
  b: { name: string } | { key: string },
): number {
  const name = (entry: typeof a) => ("name" in entry ? entry.name : entry.key);
  return name(a).localeCompare(name(b));
}

describe("ENG-001 §2 packages/domain", () => {
  const folder = join(import.meta.dirname, "../../../packages/domain/src");

  // The boundary rules keep other packages out. No import shows the clock or chance.
  it.each(readdirSync(folder))("%s reads no clock and uses no chance", (file) => {
    const source = readFileSync(join(folder, file), "utf8");
    expect(source).not.toMatch(
      /Date\.now|new Date\(\s*\)|Math\.random|performance\.|crypto/,
    );
  });
});

describe("DOM-006 §4 one place computes capacity", () => {
  const vps = join(import.meta.dirname, "../../../server/vps");
  const files = readdirSync(vps, { recursive: true, encoding: "utf8" }).filter(
    (file) => /\/(public|internal)\/.*\.ts$/.test(file) && !file.includes("node_modules"),
  );
  const uses = (file: string) =>
    /\b(capacityDays|capacitySeries|standardCalendar)\b/.test(
      readFileSync(join(vps, file), "utf8"),
    );

  it("and that is server/vps/people", () => {
    expect(files.filter(uses)).toEqual(["people/internal/capacity.ts"]);
  });
});
