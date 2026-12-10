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
import { join } from "node:path";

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

/** Returns true if any non-internal .js or .d.ts file in dist imports ./internal. */
function isInternalImported(files) {
  const importPattern =
    /(?:from|import)\s*\(?\s*["'](?:\.\/|\.\.\/)*internal(?:\.js)?["']/;
  for (const rel of files) {
    if (rel === "internal.js" || rel === "internal.d.ts" || rel === "internal.js.map") {
      continue;
    }
    if (!rel.endsWith(".js") && !rel.endsWith(".d.ts")) {
      continue;
    }
    const content = readFileSync(join(distDir, rel), "utf8");
    if (importPattern.test(content)) {
      return true;
    }
  }
  return false;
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

  const distFiles = walkFiles(distDir);
  const keepInternal = isInternalImported(distFiles);
  const internalFiles = new Set(["internal.js", "internal.d.ts", "internal.js.map"]);

  rmSync(releaseDir, { recursive: true, force: true });
  mkdirSync(releaseDistDir, { recursive: true });

  cpSync(distDir, releaseDistDir, {
    recursive: true,
    filter: (src) => {
      if (keepInternal) return true;
      const rel = src.slice(distDir.length + 1).replace(/\\/g, "/");
      return !internalFiles.has(rel);
    },
  });

  const stagedExports = {};
  for (const [key, value] of Object.entries(workspacePkg.exports ?? {})) {
    if (key === "./internal") continue;
    stagedExports[key] = value;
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
    `Staged ${PUBLISHED_NAME}@${version} in ${releaseDir} (internal files ${keepInternal ? "kept unexported" : "omitted"}).`,
  );
}

main();
