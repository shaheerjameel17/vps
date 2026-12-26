// ENG-006 §1, §5, §19.2 component token guards (split from appearance.test.ts; PLT-116, A-45).
import { describe, expect, it } from "vitest";
import {
  bareMillisecondExemptions,
  componentFiles,
  findBareMillisecondLiterals,
  findJsxNumberViolations,
  jsxNumberExemptions,
  uiSourceFiles,
} from "./appearance-scan";

const sources = import.meta.glob(
  ["../.storybook/*.{ts,tsx,css}", "../src/**/*.{ts,tsx,css}", "../styles/*.css"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

describe("ENG-006 §1, §5, §19.2 component files use tokens only", () => {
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

  it("uses a system colour only in forced colours, where tokens are not drawn (§22.1)", () => {
    const systemColour = /\b(Canvas|CanvasText|Highlight|HighlightText|ButtonBorder)\b/;
    for (const [name, source] of componentFiles.filter(([file]) =>
      file.endsWith(".css"),
    )) {
      const outside = source.replaceAll(
        /@media \(forced-colors: active\)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,
        "",
      );
      expect(outside, name).not.toMatch(systemColour);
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
