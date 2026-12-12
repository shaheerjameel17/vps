// Stages @shaheerjameel17/vps-ui into packages/ui/.release/ for GitHub Packages (Linear PLT-75).
// Plain Node with no external dependencies.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix } from "node:path";

const packageDir = join(import.meta.dirname, "..");
const distDir = join(packageDir, "dist");
const releaseDir = join(packageDir, ".release");
const releaseDistDir = join(releaseDir, "dist");

const PUBLISHED_NAME = "@shaheerjameel17/vps-ui";
const REPOSITORY_URL = "https://github.com/shaheerjameel17/vps.git";
const REGISTRY_URL = "https://npm.pkg.github.com";

function fail(message) {
  console.error(`prepare-release: ${message}`);
  process.exit(1);
}

/** Collect all file paths under `dir` relative to `dir`. */
function walkFiles(dir, prefix = "") {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...walkFiles(join(dir, entry.name), rel));
    } else {
      results.push(rel);
    }
  }
  return results;
}

/** Collect all string target paths from an exports map, relative to dist/. */
function collectPublicEntries(exportsMap) {
  const entries = new Set();
  function visit(node) {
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
  }
  visit(exportsMap);
  return [...entries];
}

/**
 * Compute the set of files in `distDir` reachable from `entryFiles` by following
 * relative module specifiers in JS/declaration files and pairing reachable `.js`
 * files with their `.js.map` source maps (ADR-014 §3.4, §3.5).
 */
function computePublicClosure(distFiles, entryFiles) {
  const distFileSet = new Set(distFiles);
  const specRe =
    /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*|reference\s+path\s*=\s*)["'](\.[^"']*)["']/g;
  const reachable = new Set();
  const queue = [...entryFiles];

  while (queue.length > 0) {
    const rel = queue.shift();
    if (!rel || reachable.has(rel)) continue;
    if (!distFileSet.has(rel)) {
      fail(`public export target dist/${rel} does not exist.`);
    }
    reachable.add(rel);

    if (rel.endsWith(".js") && distFileSet.has(`${rel}.map`)) {
      reachable.add(`${rel}.map`);
    }
    if (!rel.endsWith(".js") && !rel.endsWith(".d.ts")) {
      continue;
    }

    const content = readFileSync(join(distDir, rel), "utf8");
    const isDts = rel.endsWith(".d.ts");
    const dir = posix.dirname(rel);

    for (const match of content.matchAll(specRe)) {
      const spec = match[1];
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

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function main() {
  if (
    !existsSync(distDir) ||
    !existsSync(join(distDir, "index.js")) ||
    !existsSync(join(distDir, "index.d.ts")) ||
    !existsSync(join(distDir, "styles.css"))
  ) {
    fail("dist is missing or incomplete. Run `pnpm --filter @vps/ui build` first.");
  }

  const workspacePkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
  const version = workspacePkg.version;
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    fail(
      `packages/ui/package.json version must be x.y.z, got ${JSON.stringify(version)}.`,
    );
  }

  const changelogPath = join(packageDir, "CHANGELOG.md");
  if (!existsSync(changelogPath)) {
    fail("packages/ui/CHANGELOG.md is missing.");
  }
  const changelog = readFileSync(changelogPath, "utf8");
  const headingPattern = new RegExp(`^##\\s+${escapeRegExp(version)}(?:\\s|$)`, "m");
  if (!headingPattern.test(changelog)) {
    fail(`packages/ui/CHANGELOG.md has no "## ${version}" heading.`);
  }

  const stagedExports = {};
  for (const [key, value] of Object.entries(workspacePkg.exports ?? {})) {
    if (key === "./internal") continue;
    stagedExports[key] = value;
  }

  const distFiles = walkFiles(distDir);
  const publicEntries = collectPublicEntries(stagedExports);
  if (publicEntries.length === 0) {
    fail("no public export entries found in packages/ui/package.json.");
  }
  const reachable = computePublicClosure(distFiles, publicEntries);
  const prunedCount = distFiles.length - reachable.size;

  rmSync(releaseDir, { recursive: true, force: true });
  mkdirSync(releaseDistDir, { recursive: true });

  for (const rel of [...reachable].sort()) {
    const dest = join(releaseDistDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(distDir, rel), dest);
  }

  const stagedDistFiles = walkFiles(releaseDistDir);
  const unexpected = stagedDistFiles.filter((rel) => !reachable.has(rel));
  if (unexpected.length > 0) {
    fail(`staged dist contains unreachable file(s): ${unexpected.join(", ")}`);
  }

  const stagedPkg = {
    name: PUBLISHED_NAME,
    version,
    license: "UNLICENSED",
    type: workspacePkg.type ?? "module",
    types: workspacePkg.types,
    exports: stagedExports,
    files: [...(workspacePkg.files ?? []), "CHANGELOG.md"],
    sideEffects: workspacePkg.sideEffects,
    dependencies: workspacePkg.dependencies,
    peerDependencies: workspacePkg.peerDependencies,
    repository: {
      type: "git",
      url: REPOSITORY_URL,
      directory: "packages/ui",
    },
    publishConfig: {
      registry: REGISTRY_URL,
    },
  };

  writeFileSync(
    join(releaseDir, "package.json"),
    `${JSON.stringify(stagedPkg, null, 2)}\n`,
  );
  writeFileSync(join(releaseDir, "CHANGELOG.md"), changelog);

  const consumerReadme = [
    `# ${PUBLISHED_NAME}`,
    "",
    "The Vulto Design System in code. The design rules are in Linear ENG-006.",
    "",
    "## Install",
    "",
    "Configure `.npmrc` for the `@shaheerjameel17` scope on GitHub Packages, then alias this",
    "package as `@vps/ui` in `package.json`:",
    "",
    "```json",
    "{",
    '  "dependencies": {',
    `    "@vps/ui": "npm:${PUBLISHED_NAME}@${version}"`,
    "  }",
    "}",
    "```",
    "",
    "## Use",
    "",
    "Import the stylesheet once at the root of the app, before your own styles, and wrap the app",
    "in `VultoProvider`:",
    "",
    "```ts",
    'import "@vps/ui/styles.css";',
    'import { Button, VultoProvider } from "@vps/ui";',
    "```",
    "",
    "See the **How to consume** guide in the Vulto docs site for full setup, authentication,",
    "and upgrade instructions.",
    "",
  ].join("\n");

  writeFileSync(join(releaseDir, "README.md"), consumerReadme);
  console.log(
    `Staged ${PUBLISHED_NAME}@${version} in ${releaseDir} (${reachable.size} dist files kept, ${prunedCount} unreachable pruned).`,
  );
}

main();
