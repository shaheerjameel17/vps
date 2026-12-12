// ADR-013 §3, ENG-006 §18.4 foundation import boundaries (split from appearance.test.ts; PLT-116, A-45).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { findForbiddenFoundationImports, repoRoot, walkFiles } from "./appearance-scan";

describe("ADR-013 §3, ENG-006 §18.4 React Aria, React Stately and Lucide stay behind @vps/ui", () => {
  it("is imported only inside packages/ui across all of apps/** and packages/**", () => {
    const outsideUi = [
      ...walkFiles(
        join(repoRoot, "apps"),
        (_rel, name) =>
          /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/.test(name) && !name.endsWith(".d.ts"),
        repoRoot,
      ),
      ...walkFiles(
        join(repoRoot, "packages"),
        (rel, name) =>
          /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/.test(name) &&
          !name.endsWith(".d.ts") &&
          !rel.startsWith("packages/ui/") &&
          !rel.startsWith("packages/config/boundaries/fixtures/"),
        repoRoot,
      ),
    ];
    expect(outsideUi.length).toBeGreaterThan(20);
    for (const rel of outsideUi) {
      const source = readFileSync(join(repoRoot, rel), "utf8");
      expect(findForbiddenFoundationImports(source), rel).toEqual([]);
    }
  });

  // PLT-89 A6: self-test for the A3 workspace-wide guard.
  it("catches static, type, re-export, dynamic import() and require() of forbidden packages (self-test)", () => {
    const rac = ["react-aria", "components"].join("-");
    const ra = ["react", "aria"].join("-");
    const raUtils = ["@react-aria", "utils"].join("/");
    const stately = ["react", "stately"].join("-");
    const lucide = ["lucide", "react"].join("-");
    const sample = [
      `import { Button } from "${rac}";`,
      `import type { PressEvent } from "${ra}";`,
      `export { mergeProps } from '${raUtils}';`,
      `const mod = await import("${stately}");`,
      `const icons = require("${lucide}");`,
    ].join("\n");
    const hits = findForbiddenFoundationImports(sample);
    expect(hits).toHaveLength(5);
    expect(hits.join("\n")).toContain(rac);
    expect(hits.join("\n")).toContain(ra);
    expect(hits.join("\n")).toContain(raUtils);
    expect(hits.join("\n")).toContain(stately);
    expect(hits.join("\n")).toContain(lucide);
  });

  it("is a dependency of packages/ui only, pinned to an exact version", () => {
    const manifest = (path: string) =>
      JSON.parse(readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
    const ui = manifest("../../../packages/ui/package.json");
    expect(ui.dependencies?.["react-aria-components"]).toMatch(/^\d+\.\d+\.\d+$/);
    for (const other of ["../package.json", "../../../package.json"]) {
      const { dependencies = {}, devDependencies = {} } = manifest(other);
      const allDeps = Object.keys({ ...dependencies, ...devDependencies });
      for (const pkg of [
        "react-aria-components",
        "react-aria",
        "react-stately",
        "lucide-react",
      ]) {
        expect(allDeps, `${other} ${pkg}`).not.toContain(pkg);
      }
    }
  });
});
