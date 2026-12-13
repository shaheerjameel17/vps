// Staged release manifest verification (Linear PLT-75, ADR-013 §3.3).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const packageDir = join(import.meta.dirname, "..");
const repoRoot = join(packageDir, "../..");
const releaseWorkflowPath = join(repoRoot, ".github/workflows/release.yml");
const scriptPath = join(packageDir, "scripts/prepare-release.mjs");
const releaseDir = join(packageDir, ".release");
const releaseDistDir = join(releaseDir, "dist");

const NPM_PUBLISH_VALUE_FLAGS = new Set([
  "--access",
  "--otp",
  "--provenance-file",
  "--registry",
  "--tag",
  "--userconfig",
  "--workspace",
]);

function findBareNpmPublishPaths(yamlContent: string): string[] {
  const barePaths: string[] = [];
  for (const rawLine of yamlContent.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#") || /^description:/.test(trimmed)) continue;

    const match = /\bnpm\s+publish\b(.*)$/.exec(trimmed);
    if (!match) continue;

    const rest = match[1] ?? "";
    const tokens = rest.match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? [];
    for (let i = 0; i < tokens.length; i++) {
      const rawToken = tokens[i];
      if (!rawToken) continue;
      if (rawToken.startsWith("-")) {
        if (!rawToken.includes("=") && NPM_PUBLISH_VALUE_FLAGS.has(rawToken)) {
          i += 1;
        }
        continue;
      }
      const value = rawToken.replace(/^["']|["']$/g, "");
      if (value.includes("/") && !value.startsWith("./") && !value.startsWith("/")) {
        barePaths.push(value);
      }
    }
  }
  return barePaths;
}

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

function collectPublicEntries(exportsMap: Record<string, unknown>): string[] {
  const entries = new Set<string>();
  const visit = (node: unknown): void => {
    if (typeof node === "string") {
      const normalized = posix.normalize(node.replace(/^\.\//, ""));
      if (normalized.startsWith("dist/")) {
        entries.add(normalized.slice("dist/".length));
      }
      return;
    }
    if (node && typeof node === "object") {
      for (const value of Object.values(node)) {
        visit(value);
      }
    }
  };
  visit(exportsMap);
  return [...entries];
}

function computeReachableDistFiles(
  distDir: string,
  distFiles: string[],
  entryFiles: string[],
): Set<string> {
  const distFileSet = new Set(distFiles);
  const specRe =
    /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*|reference\s+path\s*=\s*)["'](\.[^"']*)["']/g;
  const reachable = new Set<string>();
  const queue = [...entryFiles];

  while (queue.length > 0) {
    const rel = queue.shift();
    if (!rel || reachable.has(rel) || !distFileSet.has(rel)) continue;
    reachable.add(rel);

    if (rel.endsWith(".js") && distFileSet.has(`${rel}.map`)) {
      reachable.add(`${rel}.map`);
    }
    if (!rel.endsWith(".js") && !rel.endsWith(".d.ts")) continue;

    const content = readFileSync(join(distDir, rel), "utf8");
    const isDts = rel.endsWith(".d.ts");
    const dir = posix.dirname(rel);

    for (const match of content.matchAll(specRe)) {
      const spec = match[1];
      if (!spec) continue;
      const resolved = posix.normalize(posix.join(dir, spec));
      const candidates = isDts
        ? [
            resolved.endsWith(".js") ? `${resolved.slice(0, -3)}.d.ts` : resolved,
            `${resolved}.d.ts`,
            `${resolved}/index.d.ts`,
            resolved,
          ]
        : [resolved, `${resolved}.js`, `${resolved}/index.js`];
      for (const candidate of candidates) {
        if (distFileSet.has(candidate)) {
          if (!reachable.has(candidate)) queue.push(candidate);
          break;
        }
      }
    }
  }

  return reachable;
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
    expect(stagedDistFiles).not.toContain("contrast.js");
    expect(stagedDistFiles).not.toContain("contrast.d.ts");
    expect(stagedDistFiles).not.toContain("contrast.js.map");
    expect(stagedDistFiles).not.toContain("icons/sources.js");
    expect(stagedDistFiles).not.toContain("icons/sources.d.ts");
    expect(stagedDistFiles).not.toContain("icons/sources.js.map");
  });

  it("PLT-114 ships only files reachable from public exports in the staged tarball", () => {
    const exportsMap = stagedPkg.exports as Record<string, unknown>;
    const publicEntries = collectPublicEntries(exportsMap);
    const reachable = computeReachableDistFiles(
      releaseDistDir,
      stagedDistFiles,
      publicEntries,
    );

    const packOutput = execFileSync("npm", ["pack", "--dry-run", "--json"], {
      cwd: releaseDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    const parsed = JSON.parse(packOutput) as Array<{
      files: Array<{ path: string }>;
    }>;
    const tarballPaths = (parsed[0]?.files ?? []).map((entry) => entry.path);
    const tarballDistFiles = tarballPaths
      .filter((p) => p.startsWith("dist/"))
      .map((p) => p.slice("dist/".length));
    const tarballTopFiles = tarballPaths.filter((p) => !p.startsWith("dist/")).sort();

    expect(tarballTopFiles).toEqual(["CHANGELOG.md", "README.md", "package.json"]);
    const unreachable = tarballDistFiles.filter((file) => !reachable.has(file));
    expect(unreachable).toEqual([]);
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

describe("PLT-126 release workflow publish paths", () => {
  it("passes local tarball arguments to npm publish with a leading ./ or /", () => {
    const workflow = readFileSync(releaseWorkflowPath, "utf8");
    expect(findBareNpmPublishPaths(workflow)).toEqual([]);
  });
});
