import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvedThemes } from "@vps/ui";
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
  it("scans the PLT-64 popover, menu and pill tab files", () => {
    const names = componentFiles.map(([name]) => name);
    for (const file of [
      "Popover.css",
      "Popover.tsx",
      "Menu.css",
      "Menu.tsx",
      "PillTabs.css",
      "PillTabs.tsx",
    ]) {
      expect(names, file).toContain(file);
    }
  });

  it("scans the PLT-64 docs pages and stories", () => {
    for (const page of ["Popover", "Menu", "Submenu", "PillTabs"]) {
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

  // PLT-60 left a literal `offset={4}` in Select. A number written into a JSX attribute is a
  // size that is not a token, so these components may not have one: a size comes from a
  // token variable, or from a value derived from one. PLT-64 made Select follow the rule.
  it("has no number written into a JSX attribute in the PLT-61, PLT-64, PLT-65, PLT-66, PLT-69, PLT-70, PLT-71, PLT-76, PLT-81, PLT-82 and PLT-83 components and Select", () => {
    const names = [
      "FilterChip.tsx",
      "SelectionChip.tsx",
      "LabelChip.tsx",
      "StatusLabel.tsx",
      "DateChip.tsx",
      "Select.tsx",
      "Popover.tsx",
      "Menu.tsx",
      "PillTabs.tsx",
      "Sidebar.tsx",
      "CommandPalette.tsx",
      "Avatar.tsx",
      "List.tsx",
      "GroupBand.tsx",
      "InboxItem.tsx",
      "PropertyRow.tsx",
      "Table.tsx",
      "TableCells.tsx",
      "PanelSection.tsx",
      "SidePanel.tsx",
      "PeekPanel.tsx",
      "Dialog.tsx",
      "InlineAlert.tsx",
      "Banner.tsx",
      "Toast.tsx",
      "EmptyState.tsx",
      "ErrorState.tsx",
      "LoadingState.tsx",
      "Skeleton.tsx",
      "StateBlock.tsx",
    ];
    for (const [name, source] of componentFiles.filter(([file]) =>
      names.includes(file),
    )) {
      expect(source, name).not.toMatch(/\b[\w-]+=\{\s*-?\d/);
      expect(source, name).not.toMatch(/\b[\w-]+="-?\d/);
    }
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

describe("PLT-59 React Aria stays behind @vps/ui (ADR-013 §3)", () => {
  const importsAria = /from\s+["']react-aria-components["']|from\s+["']react-aria["']/;

  it("is imported only inside packages/ui", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toMatch(importsAria);
    }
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
      expect(Object.keys({ ...dependencies, ...devDependencies })).not.toContain(
        "react-aria-components",
      );
    }
  });
});
