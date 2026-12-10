// Staged release manifest verification (Linear PLT-75, ADR-013 §3.3).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const packageDir = join(import.meta.dirname, "..");
const scriptPath = join(packageDir, "scripts/prepare-release.mjs");
const releaseDir = join(packageDir, ".release");
const releaseDistDir = join(releaseDir, "dist");

function walkFiles(dir: string, prefix = ""): string[] {
  const results: string[] = [];
  for (const name of readdirSync(dir)) {
    const rel = prefix ? `${prefix}/${name}` : name;
    if (statSync(join(dir, name)).isDirectory()) {
      results.push(...walkFiles(join(dir, name), rel));
    } else {
      results.push(rel);
    }
  }
  return results;
}

describe("PLT-75 staged release manifest", () => {
  let workspacePkg: Record<string, unknown>;
  let stagedPkg: Record<string, unknown>;
  let stagedDistFiles: string[];

  beforeAll(() => {
    if (!existsSync(join(packageDir, "dist/index.js"))) {
      throw new Error("dist is missing: run pnpm --filter @vps/ui build");
    }
    execFileSync(process.execPath, [scriptPath], { stdio: "pipe" });
    workspacePkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
    stagedPkg = JSON.parse(readFileSync(join(releaseDir, "package.json"), "utf8"));
    stagedDistFiles = walkFiles(releaseDistDir);
  });

  it("sets published name, version, license, and GitHub Packages registry", () => {
    expect(stagedPkg.name).toBe("@shaheerjameel17/vps-ui");
    expect(stagedPkg.version).toBe(workspacePkg.version);
    expect(stagedPkg.license).toBe("UNLICENSED");
    expect(stagedPkg.publishConfig).toEqual({ registry: "https://npm.pkg.github.com" });
    expect("private" in stagedPkg).toBe(false);
    expect("devDependencies" in stagedPkg).toBe(false);
    expect("scripts" in stagedPkg).toBe(false);
    expect(stagedPkg.files).toEqual([
      ...(workspacePkg.files as string[]),
      "CHANGELOG.md",
    ]);
    expect(existsSync(join(releaseDir, "CHANGELOG.md"))).toBe(true);
  });

  it("removes ./internal from exports and omits unused internal build files", () => {
    const exportsMap = stagedPkg.exports as Record<string, unknown>;
    expect("./internal" in exportsMap).toBe(false);
    expect("." in exportsMap).toBe(true);
    expect("./styles.css" in exportsMap).toBe(true);
    expect(stagedDistFiles).not.toContain("internal.js");
    expect(stagedDistFiles).not.toContain("internal.d.ts");
  });

  it("ships JS source maps with embedded sources and no CSS or declaration maps", () => {
    const jsMaps = stagedDistFiles.filter((file) => file.endsWith(".js.map"));
    const cssMaps = stagedDistFiles.filter((file) => file.endsWith(".css.map"));
    const dtsMaps = stagedDistFiles.filter((file) => file.endsWith(".d.ts.map"));

    expect(jsMaps.length).toBeGreaterThan(0);
    expect(cssMaps).toEqual([]);
    expect(dtsMaps).toEqual([]);

    const firstMap = jsMaps[0];
    expect(firstMap).toBeDefined();
    if (!firstMap) return;

    const sampleMap = JSON.parse(readFileSync(join(releaseDistDir, firstMap), "utf8"));
    expect(Array.isArray(sampleMap.sourcesContent)).toBe(true);
    expect(sampleMap.sourcesContent.length).toBeGreaterThan(0);
  });

  it("contains no react-aria-components imports in any staged .d.ts file", () => {
    const dtsFiles = stagedDistFiles.filter((file) => file.endsWith(".d.ts"));
    const leaks: string[] = [];
    for (const file of dtsFiles) {
      const content = readFileSync(join(releaseDistDir, file), "utf8");
      if (/react-aria-components/.test(content)) {
        leaks.push(file);
      }
    }
    expect(leaks).toEqual([]);
  });
});
