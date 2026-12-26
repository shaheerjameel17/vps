// Every variable of the frozen Figma v2.1 export, against the generated output.
// ENG-006 wins where they differ (§17); each such difference is listed below.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolvedDensities, resolvedThemes } from "../src/tokens/generated/resolved";
import {
  motionSpin,
  sizeOverlayDialogSm,
  sizeStateText,
  sizeSwitch,
} from "../src/tokens/generated/numbers";
import { densities, themes, type Theme } from "../scripts/tokens-lib.ts";
import { cascade } from "./css.ts";

const exported = readFileSync(
  join(
    import.meta.dirname,
    "../../../design-reference/figma/vulto-ds-v2.1-variables.txt",
  ),
  "utf8",
);

const sections = new Map<string, string[][]>();
let section = "";
for (const line of exported.split("\n")) {
  if (line.startsWith("## ")) section = line.slice(3).split(" ")[0] ?? "";
  else if (section && line.trim() && !line.startsWith("#")) {
    sections.set(section, [...(sections.get(section) ?? []), line.split("|")]);
  }
}
const rows = (name: string) => sections.get(name) ?? [];

const styles = [
  "display",
  "title-lg",
  "title",
  "subtitle",
  "body",
  "body-strong",
  "label",
  "meta",
  "caption",
  "mono",
  "numeric",
  "reading",
];

/** Intentional differences from the export. None of them changes an exported value. */
const differences = {
  // ENG-006 §15.1: Figma keeps Compact as its first mode; code defaults to Comfortable.
  defaultDensity: "comfortable" as const,
  // Names the export does not have.
  added: new Set([
    // ENG-006 §15.2 (r15): not in Figma.
    "type/reading/size",
    "type/reading/line-height",
    // ENG-006 §4: Figma holds these in text styles, not in variables.
    ...styles.flatMap((style) =>
      ["family", "weight", "variant-numeric"].map((p) => `type/${style}/${p}`),
    ),
    // ENG-006 §5: Figma holds these as effect styles and component strokes.
    "elevation/0",
    "elevation/1",
    "elevation/2",
    "elevation/3",
    "focus/ring",
    "focus/ring-offset",
    // PLT-79: avatar initials sizes, to be recorded in ENG-006 r20.
    ...["xs", "sm", "md", "lg"].map((size) => `size/avatar-initials/${size}`),
    // PLT-77: the board column's width, to be recorded in ENG-006.
    "size/column/board",
    // PLT-81: the overlay stacking order, to be recorded in ENG-006.
    ...[
      "base",
      "raised",
      "sticky",
      "sticky-corner",
      "panel",
      "modal",
      "popover",
      "toast",
      "tooltip",
    ].map((layer) => `z/${layer}`),
    // PLT-82: the toast's width and auto-dismiss time, to be recorded in ENG-006.
    "size/overlay/toast",
    "toast/timeout",
    // PLT-92 (ENG-006@r20 §19.2, §19.3): new tokens and Light bg/hover primitive.
    "color/neutral/150",
    "space/popover-gap",
    ...["xs", "sm", "md", "lg"].map((size) => `size/avatar/${size}`),
    "size/label",
    "size/switch",
    "size/keycap",
    "size/property-label",
    "size/state-text",
    "size/column/min",
    "size/column/number",
    "size/table/header",
    "size/menu-item",
    "size/tabbar",
    "motion/tooltip-delay",
    "motion/hover-intent",
    "motion/spin",
    "color/status/danger/hover",
    "color/status/danger/pressed",
    // PLT-94: top bar height and reading column width (ENG-006 r21 candidates).
    "size/topbar",
    "size/column/reading",
    // PLT-105: >= 3:1 hover/open border for fields, choices and calendar today (ENG-006 r21).
    "color/border/field-hover",
    // PLT-156 (ENG-006@r23 §22.4): solid avatar colours, the same in Light and Dark.
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, "on"].map((key) => `color/avatar/${key}`),
  ]),
  // ENG-006@r20 §19.3 value changes in Light.
  primitives: new Map([["categorical/9/fg", "#428F0B"]]),
  semanticLight: new Map([
    ["color/bg/hover", "#EDEFF2"],
    ["color/data/cat/9/fg", "#428F0B"],
    ["color/data/cat/9/border", "#428F0B"],
  ]),
  // PLT-94: Dark data/util/mid darkened to blue.500 so text.primary meets 4.5:1 (5.11:1).
  semanticDark: new Map([["color/data/util/mid", "#3557CC"]]),
};

/** One canonical spelling for a value from either side. */
function canonical(value: string): string {
  const hex = /^#([0-9A-F]{6})(?:@(\d+))?$/i.exec(value);
  if (hex) {
    const n = Number.parseInt(hex[1] ?? "", 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Number(hex[2] ?? 100)})`;
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/.exec(value);
  if (rgb) return `rgba(${rgb.slice(1).join(",")})`;
  return value.replace(/^"(.*)"$/, "$1").replace(/(px|ms)$/, "");
}

const primitives = new Map(rows("Primitives").map(([n = "", , v = ""]) => [n, v]));
const product = new Map(rows("Product").map(([n = "", , v = ""]) => [n, v]));

/** Follows the export's own ">" aliases. */
function follow(value: string): string {
  if (!value.startsWith(">")) return value;
  const name = value.slice(1);
  const next = product.get(name) ?? primitives.get(name);
  if (next === undefined) throw new Error(`Export alias not found: ${name}`);
  return follow(next);
}

const maps: Record<Theme, Record<string, string>> = resolvedThemes;
const dotted = (name: string) => name.replaceAll("/", ".");
const cssName = (name: string) => `--${name.replaceAll("/", "-")}`;

/** The generated value in a theme, from both the stylesheet and the TypeScript map. */
function expectBoth(theme: Theme, name: string, expected: string) {
  const label = `${name} (${theme})`;
  const computed = cascade({ theme }).compute(cssName(name));
  expect(canonical(computed), `CSS ${label}`).toBe(canonical(expected));
  expect(canonical(maps[theme][dotted(name)] ?? "missing"), `TS ${label}`).toBe(
    canonical(expected),
  );
}

describe("ENG-006 §17 fidelity to the frozen Figma v2.1 export", () => {
  it("reads all 349 variables", () => {
    expect(
      ["Primitives", "Semantic", "Product", "Scale", "Density"].map(
        (s) => rows(s).length,
      ),
    ).toEqual([140, 100, 22, 74, 13]);
  });

  it("has all 140 primitives with identical values", () => {
    for (const theme of themes) {
      for (const [name, value] of primitives) {
        expectBoth(theme, `color/${name}`, differences.primitives.get(name) ?? value);
      }
    }
  });

  it("has all 100 semantic variables with identical values in light and dark", () => {
    for (const [name = "", light = "", dark = ""] of rows("Semantic")) {
      expectBoth("light", name, differences.semanticLight.get(name) ?? follow(light));
      expectBoth(
        "dark",
        name,
        differences.semanticDark.get(name) ?? follow(dark === "=" ? light : dark),
      );
    }
  });

  // Intentional difference (ENG-006 §3.4): Product variables are flattened into the
  // semantic roles, so the stylesheet has no variable of their own. They stay in
  // `resolvedThemes`.
  it("has all 22 product variables, flattened into their semantic role", () => {
    for (const [name, value] of product) {
      const mode = name.endsWith("/dark") ? "dark" : "light";
      const role = name.slice(0, name.lastIndexOf("/"));
      expectBoth(mode, role, follow(value));
      expect(canonical(maps[mode][dotted(name)] ?? "missing")).toBe(
        canonical(follow(value)),
      );
      expect(cascade({ theme: mode }).names).not.toContain(cssName(name));
    }
  });

  it("has all 74 scale variables with identical values", () => {
    for (const theme of themes) {
      for (const [name = "", , value = ""] of rows("Scale")) {
        expectBoth(theme, name, value);
      }
    }
  });

  it("has all 13 density variables with identical values in both modes", () => {
    for (const [name = "", , ...values] of rows("Density")) {
      densities.forEach((density, index) => {
        const computed = cascade({ density }).compute(cssName(name));
        expect(canonical(computed), `${name} ${density}`).toBe(values[index]);
        const map: Record<string, string> = resolvedDensities[density];
        expect(canonical(map[dotted(name)] ?? "missing")).toBe(values[index]);
      });
    }
  });

  it("defaults to light and comfortable with no attributes (§15.1)", () => {
    const bare = cascade();
    const expected = cascade({
      theme: "light",
      density: differences.defaultDensity as "comfortable",
    });
    for (const name of expected.names) {
      expect(bare.compute(name), name).toBe(expected.compute(name));
    }
    expect(bare.compute("--size-row-default")).toBe("44px");
  });

  it("adds nothing beyond the listed differences", () => {
    const known = new Set(
      [
        ...[...primitives.keys()].map((name) => `color/${name}`),
        ...["Semantic", "Scale", "Density"].flatMap((s) => rows(s).map(([n = ""]) => n)),
        ...differences.added,
      ].map(cssName),
    );
    const emitted = cascade().names;
    expect(emitted.filter((name) => !known.has(name))).toEqual([]);
    expect([...known].filter((name) => !emitted.includes(name))).toEqual([]);
  });

  it("matches ENG-006 §4 and §15.2 type styles", () => {
    const table: [string, number, number, number][] = [
      ["display", 24, 32, 600],
      ["title-lg", 20, 28, 600],
      ["title", 16, 24, 600],
      ["subtitle", 14, 20, 600],
      ["body", 13, 20, 400],
      ["body-strong", 13, 20, 500],
      ["label", 12, 16, 500],
      ["meta", 12, 16, 400],
      ["caption", 11, 16, 500],
      ["mono", 12, 16, 500],
      ["numeric", 13, 20, 500],
      ["reading", 15, 24, 400],
    ];
    const { compute } = cascade();
    for (const [style, size, lineHeight, weight] of table) {
      expect(
        ["size", "line-height", "weight", "family", "variant-numeric"].map((p) =>
          compute(`--type-${style}-${p}`),
        ),
        style,
      ).toEqual([
        `${size}px`,
        `${lineHeight}px`,
        `${weight}`,
        style === "mono" ? '"Geist Mono"' : '"Geist"',
        style === "numeric" ? "tabular-nums" : "normal",
      ]);
    }
  });
});

describe("ENG-006 §19.2 token alias parity", () => {
  it("keeps size/table/header equal to size/row/dense in both densities", () => {
    for (const density of densities) {
      expect(resolvedDensities[density]["size.table.header"]).toBe(
        resolvedDensities[density]["size.row.dense"],
      );
    }
  });

  it("keeps size/state-text equal to size/overlay/dialog-sm", () => {
    expect(resolvedThemes.light["size.state-text"]).toBe(
      resolvedThemes.light["size.overlay.dialog-sm"],
    );
    expect(sizeStateText).toBe(sizeOverlayDialogSm);
  });

  it("keeps size/switch equal to twice size/icon/lg", () => {
    for (const density of densities) {
      const iconLg = Number.parseFloat(resolvedDensities[density]["size.icon.lg"]);
      expect(sizeSwitch).toBe(iconLg * 2);
      expect(resolvedThemes.light["size.switch"]).toBe(`${iconLg * 2}px`);
    }
  });

  // PLT-105 (A-40): parity test for motion/spin across themes, densities, CSS and TS.
  it("keeps motion/spin equal across themes, densities, CSS and TS", () => {
    expect(motionSpin).toBe(1040);
    for (const theme of themes) {
      expectBoth(theme, "motion/spin", "1040ms");
    }
    for (const density of densities) {
      expect(cascade({ density }).compute("--motion-spin")).toBe("1040ms");
    }
  });
});
