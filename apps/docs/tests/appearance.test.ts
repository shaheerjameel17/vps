import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvedThemes } from "@vps/ui/internal";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  initialAppearance,
  readAppearance,
} from "../.storybook/appearance";
import { themes } from "../.storybook/theme";

const glyphSources = import.meta.glob("../../../packages/ui/src/glyphs/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const sources = import.meta.glob(
  ["../.storybook/*.{ts,tsx,css}", "../src/**/*.{ts,tsx,css}", "../styles/*.css"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

describe("PLT-40 theme and density switches", () => {
  it("starts Light and Comfortable", () => {
    expect(initialAppearance).toEqual({ theme: "light", density: "comfortable" });
    expect(readAppearance()).toEqual(initialAppearance);
  });

  it("accepts only known values", () => {
    expect(readAppearance({ theme: "dark", density: "compact" })).toEqual({
      theme: "dark",
      density: "compact",
    });
    expect(readAppearance({ theme: "neon", density: 3 })).toEqual(initialAppearance);
  });

  it("sets data-theme and data-density", () => {
    const element = { dataset: {} as Record<string, string> };
    applyAppearance(element as unknown as HTMLElement, {
      theme: "dark",
      density: "compact",
    });
    expect(element.dataset).toEqual({ theme: "dark", density: "compact" });
  });
});

describe("PLT-40 docs chrome uses tokens only", () => {
  it("builds each Storybook theme from the resolved constants", () => {
    for (const name of ["light", "dark"] as const) {
      expect(themes[name].base).toBe(name);
      expect(themes[name].appBg).toBe(resolvedThemes[name]["color.bg.canvas"]);
      expect(themes[name].colorSecondary).toBe(
        resolvedThemes[name]["color.accent.default"],
      );
    }
  });

  it("has no hand-written colour", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
    }
  });

  // PLT-43. The pages only: the older Storybook chrome and token check still type
  // some pixel values.
  it("has no hand-written size, time, easing or font on the Foundations pages", () => {
    const pages = Object.entries(sources).filter(
      ([path]) => path.startsWith("../src/") && !path.includes("TokenCheck"),
    );
    expect(pages.length).toBeGreaterThan(10);
    for (const [path, source] of pages) {
      expect(source, path).not.toMatch(/\d(px|ms|rem|em|s)\b/);
      expect(source, path).not.toMatch(/cubic-bezier\(|["']Geist/);
      expect(source, path).not.toMatch(
        /\b(width|height|gap|padding\w*|margin\w*|borderRadius|fontSize|fontWeight|lineHeight|letterSpacing)\s*:\s*["'`]?-?(?![\d.]*%)[1-9]/i,
      );
    }
  });

  // PLT-44. The icon page and its data are scanned like every other page.
  it("scans the PLT-44 icon page and data", () => {
    for (const file of ["Icons.tsx", "Icons.stories.tsx", "icon-data.ts"]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-58. The glyph page data and the glyph components are scanned too.
  it("scans the PLT-58 glyph data and components", () => {
    expect(Object.keys(sources)).toContain("../src/glyph-data.ts");
    expect(Object.keys(glyphSources).length).toBeGreaterThanOrEqual(4);
  });

  it("has no hand-written colour, unit or stroke width in the glyph components", () => {
    for (const [path, source] of Object.entries(glyphSources)) {
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
      expect(source, path).not.toMatch(/\d(px|ms|rem|em)\b/);
      expect(source, path).not.toMatch(/stroke-?width\s*[=:]\s*["'{]?\s*[\d.]/i);
      expect(source, path).not.toMatch(/accent/);
    }
  });
});

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const uiSrcDirectory = join(repoRoot, "packages/ui/src");

function walkFiles(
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

const uiSourceFiles = walkFiles(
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
const jsxNumberExemptions: Readonly<Record<string, string>> = {
  "components/Checkbox.tsx": "inline SVG viewBox coordinates for the checkbox tick",
  "components/Spinner.tsx":
    "inline SVG viewBox and circle geometry (cx, cy, r) for the spinner",
  "glyphs/PriorityIcon.tsx":
    "inline SVG glyph geometry (rect/circle coordinates in the 16x16 viewBox)",
  "glyphs/TaskStatusIcon.tsx":
    "inline SVG glyph geometry (circle coordinates in the 16x16 viewBox)",
};

/** Strips JS/TS comments while preserving line count so prose comments do not false-positive. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/** Finds JSX attributes with raw numeric literals (e.g. `offset={4}` or `width="12"`). */
function findJsxNumberViolations(source: string): string[] {
  const cleaned = stripComments(source);
  const patterns = [/\b[\w-]+=\{\s*-?\d[^}]*\}/g, /\b[\w-]+="-?\d[^"]*"/g];
  return patterns.flatMap((pattern) => [...cleaned.matchAll(pattern)].map((m) => m[0]));
}

/**
 * Named exemptions for bare millisecond literals in TS/TSX (PLT-89 A5).
 * Keep empty unless a non-token timer literal has an explicit, documented reason.
 */
const bareMillisecondExemptions: Readonly<Record<string, string>> = {};

const timerIdentifierPattern = /(delay|duration|timeout)$/i;

/**
 * Finds bare millisecond numeric literals passed to `setTimeout` / `setInterval` or
 * assigned to delay/duration/timeout-like JSX props, object properties, or defaults (PLT-89 A5).
 */
function findBareMillisecondLiterals(filePath: string, source: string): string[] {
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
function findForbiddenFoundationImports(source: string): string[] {
  const cleaned = stripComments(source);
  return [...cleaned.matchAll(forbiddenFoundationPattern)].map((match) => match[0]);
}

// PLT-59. The component files are scanned like the pages: every colour, size, radius,
// duration, easing and font in them is a token. Stylesheets are read from disk because
// Vitest returns an empty string for a stylesheet imported as text.
const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const componentFiles = readdirSync(componentsDirectory)
  .filter((name) => /\.(css|ts|tsx)$/.test(name) && !name.endsWith(".d.ts"))
  .map((name) => [name, readFileSync(join(componentsDirectory, name), "utf8")] as const);

describe("PLT-59 component files use tokens only", () => {
  it("scans the Button, Tooltip and Keycap files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Button.css",
      "Button.tsx",
      "Tooltip.css",
      "Tooltip.tsx",
      "Keycap.css",
      "Keycap.tsx",
      "shortcut.ts",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  // PLT-60. The form controls and their docs pages are scanned too.
  it("scans the PLT-60 field, input, choice and select files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Field.css",
      "Field.tsx",
      "TextField.css",
      "TextField.tsx",
      "Checkbox.css",
      "Checkbox.tsx",
      "Radio.css",
      "Radio.tsx",
      "Switch.css",
      "Switch.tsx",
      "Select.css",
      "Select.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-60 docs pages and stories", () => {
    for (const page of [
      "TextField",
      "TextArea",
      "Checkbox",
      "Radio",
      "Switch",
      "Select",
    ]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-61. The chips and labels and their docs pages are scanned too.
  it("scans the PLT-61 chip and label files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "FilterChip.css",
      "FilterChip.tsx",
      "SelectionChip.css",
      "SelectionChip.tsx",
      "LabelChip.css",
      "LabelChip.tsx",
      "StatusLabel.css",
      "StatusLabel.tsx",
      "DateChip.css",
      "DateChip.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-61 docs pages and stories", () => {
    for (const page of [
      "FilterChip",
      "SelectionChip",
      "LabelChip",
      "StatusLabel",
      "DateChip",
    ]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-64. The popover, menu and tabs and their docs pages are scanned too.
  it("scans the PLT-64 popover, menu and tab files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Popover.css",
      "Popover.tsx",
      "Menu.css",
      "Menu.tsx",
      "Tabs.css",
      "Tabs.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-64 docs pages and stories", () => {
    for (const page of ["Popover", "Menu", "Submenu", "Tabs"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-65. The sidebar and its docs page are scanned too.
  it("scans the PLT-65 sidebar files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of ["Sidebar.css", "Sidebar.tsx"]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-65 docs page and stories", () => {
    for (const file of ["Sidebar.tsx", "Sidebar.stories.tsx"]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-66. The command palette, its shortcut hook and its docs page are scanned too.
  it("scans the PLT-66 command palette files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "CommandPalette.css",
      "CommandPalette.tsx",
      "commandPaletteShortcut.ts",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-66 docs page and stories", () => {
    for (const file of ["CommandPalette.tsx", "CommandPalette.stories.tsx"]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-69. The avatar, the list with its row, and the group band are scanned too.
  it("scans the PLT-69 avatar, list and group band files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Avatar.css",
      "Avatar.tsx",
      "List.css",
      "List.tsx",
      "GroupBand.css",
      "GroupBand.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-69 docs pages and stories", () => {
    for (const page of ["Avatar", "ListRow", "GroupBand"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-70. The inbox item, the property row, the relative time and the docs pages are scanned.
  it("scans the PLT-70 inbox item, property row and relative time files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "InboxItem.css",
      "InboxItem.tsx",
      "PropertyRow.css",
      "PropertyRow.tsx",
      "relativeTime.ts",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-70 docs pages and stories", () => {
    for (const page of ["InboxItem", "PropertyRow"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-71. The table, its cell renderers and the docs page are scanned too.
  it("scans the PLT-71 table and cell renderer files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of ["Table.css", "Table.tsx", "TableCells.css", "TableCells.tsx"]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-71 docs page and stories", () => {
    for (const file of ["Table.tsx", "Table.stories.tsx"]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-76. The panel family and its docs pages and stories are scanned too.
  it("scans the PLT-76 panel files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "PanelSection.css",
      "PanelSection.tsx",
      "SidePanel.css",
      "SidePanel.tsx",
      "PeekPanel.css",
      "PeekPanel.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-76 docs pages and stories", () => {
    for (const page of ["PanelSection", "SidePanel", "PeekPanel"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-81. The dialog, the modal layer and the dialog's docs page are scanned too.
  it("scans the PLT-81 dialog files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Dialog.css",
      "Dialog.tsx",
      "modalLayer.tsx",
      "useIsScrollable.ts",
    ]) {
      expect(names, file).toContain(file);
    }
    for (const file of [
      "Dialog.tsx",
      "Dialog.stories.tsx",
      "OverlayStacking.stories.tsx",
    ]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-82. The callouts, the toast queue and their docs pages are scanned too.
  it("scans the PLT-82 callout files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "callout.css",
      "calloutTone.tsx",
      "InlineAlert.css",
      "InlineAlert.tsx",
      "Banner.css",
      "Banner.tsx",
      "Toast.css",
      "Toast.tsx",
      "toastQueue.ts",
    ]) {
      expect(names, file).toContain(file);
    }
    for (const page of ["InlineAlert", "Banner", "Toast"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-83. The empty, loading and error states, their shared parts and their pages.
  it("scans the PLT-83 state files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Announcement.tsx",
      "EmptyState.css",
      "EmptyState.tsx",
      "ErrorState.css",
      "ErrorState.tsx",
      "LoadingState.css",
      "LoadingState.tsx",
      "Skeleton.css",
      "Skeleton.tsx",
      "Spinner.css",
      "Spinner.tsx",
      "StateBlock.css",
      "StateBlock.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
    for (const page of ["EmptyState", "LoadingState", "ErrorState", "States"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-50. The AppShell and PageHeader patterns and their docs pages and stories are scanned.
  it("scans the PLT-50 app shell and page header files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "AppShell.css",
      "AppShell.tsx",
      "PageHeader.css",
      "PageHeader.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
    for (const page of ["AppShell", "PageHeader"]) {
      for (const file of [`${page}.tsx`, `${page}.stories.tsx`]) {
        expect(Object.keys(sources), file).toContain(`../src/${file}`);
      }
    }
  });

  // PLT-89 A1: every source file under packages/ui/src is checked automatically for numeric
  // JSX attributes, minus the named exemption list above (replaces the hand-written list).
  it("has no number written into a JSX attribute in packages/ui/src (minus named exemptions)", () => {
    const names = uiSourceFiles.map(([rel]) => rel);
    expect(names).toContain("components/Board.tsx");
    for (const exempted of Object.keys(jsxNumberExemptions)) {
      expect(names, `stale exemption ${exempted}`).toContain(exempted);
    }
    for (const [rel, source] of uiSourceFiles) {
      if (rel in jsxNumberExemptions) continue;
      expect(findJsxNumberViolations(source), rel).toEqual([]);
    }
  });

  // PLT-89 A5: catch bare millisecond literals in timers and delay/duration/timeout props.
  it("has no bare millisecond numbers in timers or delay/duration/timeout props in packages/ui/src", () => {
    const names = uiSourceFiles.map(([rel]) => rel);
    expect(names.length).toBeGreaterThan(40);
    for (const exempted of Object.keys(bareMillisecondExemptions)) {
      expect(names, `stale exemption ${exempted}`).toContain(exempted);
    }
    for (const [rel, source] of uiSourceFiles) {
      if (rel in bareMillisecondExemptions) continue;
      expect(findBareMillisecondLiterals(rel, source), rel).toEqual([]);
    }
  });

  // PLT-89 A6: self-tests for the A1 and A5 guards.
  it("catches deliberately bad JSX numbers and bare millisecond literals (self-test)", () => {
    expect(
      findJsxNumberViolations("export const X = () => <Popover offset={4} />;"),
    ).toEqual(["offset={4}"]);
    expect(findJsxNumberViolations('export const X = () => <div width="12" />;')).toEqual(
      ['width="12"'],
    );
    expect(
      findJsxNumberViolations(
        "// comment mentioning tabIndex={-1}\nexport const X = () => <div />;",
      ),
    ).toEqual([]);

    expect(
      findBareMillisecondLiterals(
        "bad.tsx",
        [
          "setTimeout(() => {}, 400);",
          "window.setInterval(tick, 250);",
          "export const T = () => <Tooltip delay={400} closeDelay={150} />;",
          "const opts = { timeout: 6000, duration: 200 };",
          "const openDelay = 300;",
        ].join("\n"),
      ),
    ).toEqual([
      "setTimeout(..., 400)",
      "setInterval(..., 250)",
      "delay={400}",
      "closeDelay={150}",
      "timeout: 6000",
      "duration: 200",
      "openDelay = 300",
    ]);
  });

  it("has no hand-written colour, size, time, easing or font", () => {
    for (const [name, source] of componentFiles) {
      expect(source, name).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
      expect(source, name).not.toMatch(/\d(px|ms|rem|em|s)\b/);
      expect(source, name).not.toMatch(/cubic-bezier\(|["']Geist|font-family:\s*[^v\s]/);
    }
  });

  it("gives every colour property a token, or a keyword that is not a colour value", () => {
    const colourProperty =
      /^\s*(--vps-button-(?:text|bg|border)|color|background(?:-color)?|border(?:-[\w]+)?-color|outline-color|fill|stroke):\s*([^;]+);/gim;
    for (const [name, source] of componentFiles.filter(([file]) =>
      file.endsWith(".css"),
    )) {
      for (const [, property, value] of source.matchAll(colourProperty)) {
        expect(value, `${name} ${property}`).toMatch(
          /^(var\(--[\w-]+\)|transparent|currentColor|inherit|none)$/,
        );
      }
    }
  });

  it("sets radius, spacing and sizes from the token variables", () => {
    for (const [name, source] of componentFiles.filter(([file]) =>
      file.endsWith(".css"),
    )) {
      for (const [, property, value] of source.matchAll(
        /^\s*(border-radius|padding[\w-]*|margin[\w-]*|gap|block-size|inline-size|min-[\w-]+size):\s*([^;]+);/gim,
      )) {
        expect(value, `${name} ${property}`).toMatch(/var\(--|^0$|^0 /);
      }
    }
  });
});

describe("PLT-59 / PLT-89 React Aria, React Stately and Lucide stay behind @vps/ui (ADR-013 §3, ENG-006 §18.4)", () => {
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
