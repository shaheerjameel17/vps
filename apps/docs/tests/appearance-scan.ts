// Shared source-scanning helpers for the split appearance tests (Linear PLT-116, audit A-45).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
export const uiSrcDirectory = join(repoRoot, "packages/ui/src");

export function walkFiles(
  dir: string,
  predicate: (relPath: string, name: string) => boolean,
  baseDir = dir,
): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === "dist" ||
      entry.name === "coverage" ||
      entry.name === ".turbo"
    ) {
      continue;
    }
    const full = join(dir, entry.name);
    const rel = relative(baseDir, full).replaceAll("\\", "/");
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate, baseDir));
    } else if (predicate(rel, entry.name)) {
      results.push(rel);
    }
  }
  return results.sort();
}

export const uiSourceFiles = walkFiles(
  uiSrcDirectory,
  (rel, name) =>
    /\.(ts|tsx)$/.test(name) &&
    !name.endsWith(".d.ts") &&
    !rel.startsWith("tokens/generated/"),
).map((rel) => [rel, readFileSync(join(uiSrcDirectory, rel), "utf8")] as const);

/**
 * Named exemptions for the "no numbers in JSX attributes" guard (PLT-89 A1).
 * Every other source file under `packages/ui/src` is checked automatically.
 */
export const jsxNumberExemptions: Readonly<Record<string, string>> = {
  "components/Checkbox.tsx": "inline SVG viewBox coordinates for the checkbox tick",
  "components/Spinner.tsx":
    "inline SVG viewBox and circle geometry (cx, cy, r) for the spinner",
  "glyphs/PriorityIcon.tsx":
    "inline SVG glyph geometry (rect/circle coordinates in the 16x16 viewBox)",
  "glyphs/TaskStatusIcon.tsx":
    "inline SVG glyph geometry (circle coordinates in the 16x16 viewBox)",
};

/** Strips JS/TS comments while preserving line count so prose comments do not false-positive. */
export function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/** Finds JSX attributes with raw numeric literals (e.g. `offset={4}` or `width="12"`). */
export function findJsxNumberViolations(source: string): string[] {
  const cleaned = stripComments(source);
  const patterns = [/\b[\w-]+=\{\s*-?\d[^}]*\}/g, /\b[\w-]+="-?\d[^"]*"/g];
  return patterns.flatMap((pattern) => [...cleaned.matchAll(pattern)].map((m) => m[0]));
}

/**
 * Named exemptions for bare millisecond literals in TS/TSX (PLT-89 A5).
 * Keep empty unless a non-token timer literal has an explicit, documented reason.
 */
export const bareMillisecondExemptions: Readonly<Record<string, string>> = {};

const timerIdentifierPattern = /(delay|duration|timeout)$/i;

/**
 * Finds bare millisecond numeric literals passed to `setTimeout` / `setInterval` or
 * assigned to delay/duration/timeout-like JSX props, object properties, or defaults (PLT-89 A5).
 */
export function findBareMillisecondLiterals(filePath: string, source: string): string[] {
  const sf = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const violations: string[] = [];

  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      const callee = ts.isIdentifier(expr)
        ? expr.text
        : ts.isPropertyAccessExpression(expr)
          ? expr.name.text
          : "";
      if (
        (callee === "setTimeout" || callee === "setInterval") &&
        node.arguments.length >= 2
      ) {
        const delayArg = node.arguments[1];
        if (delayArg && ts.isNumericLiteral(delayArg)) {
          violations.push(`${callee}(..., ${delayArg.text})`);
        }
      }
    }
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      timerIdentifierPattern.test(node.name.text) &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression &&
      ts.isNumericLiteral(node.initializer.expression)
    ) {
      violations.push(`${node.name.text}={${node.initializer.expression.text}}`);
    }
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      timerIdentifierPattern.test(node.name.text) &&
      ts.isNumericLiteral(node.initializer)
    ) {
      violations.push(`${node.name.text}: ${node.initializer.text}`);
    }
    if (
      (ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
      ts.isIdentifier(node.name) &&
      timerIdentifierPattern.test(node.name.text) &&
      node.initializer &&
      ts.isNumericLiteral(node.initializer)
    ) {
      violations.push(`${node.name.text} = ${node.initializer.text}`);
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return violations;
}

const forbiddenFoundationPattern = new RegExp(
  [
    "(?:\\b(?:from|import)\\s+|\\b(?:import|require)\\s*\\(\\s*(?:\\/\\*[\\s\\S]*?\\*\\/\\s*)?)",
    "[\"'`]",
    "(",
    [
      "react-aria-components",
      "react-aria",
      "@react-aria\\/[^\"'`]+",
      "react-stately",
      "lucide-react",
    ].join("|"),
    ")(?:\\/[^\"'`]*)?",
    "[\"'`]",
  ].join(""),
  "g",
);

/** Finds static imports, `import type`, `export ... from`, dynamic `import()` and `require()` of forbidden packages (PLT-89 A3). */
export function findForbiddenFoundationImports(source: string): string[] {
  const cleaned = stripComments(source);
  return [...cleaned.matchAll(forbiddenFoundationPattern)].map((match) => match[0]);
}

// PLT-59. The component files are scanned like the pages: every colour, size, radius,
// duration, easing and font in them is a token. Stylesheets are read from disk because
// Vitest returns an empty string for a stylesheet imported as text.
const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
export const componentFiles = readdirSync(componentsDirectory)
  .filter((name) => /\.(css|ts|tsx)$/.test(name) && !name.endsWith(".d.ts"))
  .map((name) => [name, readFileSync(join(componentsDirectory, name), "utf8")] as const);
