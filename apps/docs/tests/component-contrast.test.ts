// Contrast of every component in Light and Dark (Linear ENG-006 §8, PLT-89 A4):
// 4.5:1 for text, 3:1 for icons, borders and focus rings. Disabled text and icons are
// exempt (§3.2) and hairlines are not required to be visible (§14.1).
//
// PLT-89 A4: pairs where a component CSS rule declares both foreground and background
// token variables are generated directly from packages/ui/src/components/*.css. The
// hand-written `inheritedPairs` list below covers ONLY pairs the CSS cannot show in a
// single rule (transparent/inherited backgrounds from a parent, focus rings, outer-surface
// borders, or state rules that override only background while inheriting foreground).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvedThemes } from "@vps/ui/internal";
import {
  contrastRatio,
  markContrastMinimum,
  textContrastMinimum,
} from "@vps/ui/internal";
import {
  mediaBlock,
  readComponentCss,
  ruleBodies,
  ruleDeclarations,
  stripCssComments,
} from "./css";
import { describe, expect, it } from "vitest";

type ContrastPair = readonly [
  name: string,
  foreground: string,
  background: string,
  minimum: number,
];

interface CssRule {
  file: string;
  selector: string;
  decls: Record<string, string>;
}

interface ForegroundOnlyRule {
  file: string;
  selector: string;
  foreground: string;
}

const text = (name: string, foreground: string, background: string): ContrastPair => [
  name,
  foreground,
  background,
  textContrastMinimum,
];

const mark = (name: string, foreground: string, background: string): ContrastPair => [
  name,
  foreground,
  background,
  markContrastMinimum,
];

const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);

/** Maps CSS variable names (`--color-text-primary`) to token keys (`text.primary`). */
const cssVarToColorToken = new Map<string, string>(
  Object.keys(resolvedThemes.light)
    .filter((key) => key.startsWith("color."))
    .map((key) => [`--${key.replaceAll(".", "-")}`, key.slice("color.".length)]),
);

const varRefPattern = /^var\((--[\w-]+)\)$/;

/** Extracts the target element's last `.vps-*` class from a selector so child custom props do not bleed into parents. */
function targetClass(selector: string): string | null {
  const firstBranch = selector.split(",")[0] ?? selector;
  const classes = [...firstBranch.matchAll(/\.vps-[\w-]+/g)].map((m) => m[0]);
  return classes.at(-1) ?? null;
}

/** Parses top-level and `@media`-nested rules from a component CSS file. */
function parseCssRules(file: string, css: string): CssRule[] {
  const noComments = stripCssComments(css);
  const unwrapped = noComments.replace(/@media[^{]+\{([\s\S]*?)\}\s*\}/g, "$1}");
  const rules: CssRule[] = [];
  for (const match of unwrapped.matchAll(/([^{}@]+)\{([^{}]+)\}/g)) {
    const selector = (match[1] ?? "").trim().replace(/\s+/g, " ");
    const body = match[2] ?? "";
    const decls: Record<string, string> = {};
    for (const part of body.split(";")) {
      const colon = part.indexOf(":");
      if (colon === -1) continue;
      const prop = part.slice(0, colon).trim();
      const value = part.slice(colon + 1).trim();
      if (prop && value) decls[prop] = value;
    }
    if (selector && Object.keys(decls).length > 0) {
      rules.push({ file, selector, decls });
    }
  }
  return rules;
}

/** Rules where the CSS declares both tokens, but the foreground is never painted on that background in the DOM. */
const generatedPairExemptions: Readonly<Record<string, string>> = {
  "Checkbox.css::.vps-checkbox__box":
    "tick SVG is only rendered when [data-selected] or [data-indeterminate] sets background to accent.default",
};

function isDisabledRule(selector: string, fgToken: string): boolean {
  return fgToken === "text.disabled" || /\[data-disabled\]|:disabled\b/.test(selector);
}

function isMarkRule(selector: string, fgToken: string): boolean {
  return (
    fgToken.startsWith("icon.") ||
    fgToken.endsWith(".icon") ||
    fgToken.endsWith(".fg") ||
    fgToken.startsWith("border.") ||
    fgToken.startsWith("focus.") ||
    /\.vps-checkbox__box\b|\.vps-switch__track\b|\.vps-board-column__ghost\b|\.vps-selection-chip__remove\b/.test(
      selector,
    )
  );
}

/**
 * Extracts contrast pairs directly from component CSS rules that declare both a
 * foreground and background colour token (directly or via component-local custom properties),
 * plus rules that declare a foreground token without a concrete background token.
 */
function extractCssContrastData(files: readonly (readonly [string, string])[]): {
  generatedPairs: ContrastPair[];
  foregroundOnlyRules: ForegroundOnlyRule[];
} {
  const generatedPairs: ContrastPair[] = [];
  const foregroundOnlyRules: ForegroundOnlyRule[] = [];

  for (const [file, css] of files) {
    const rules = parseCssRules(file, css);
    const textVarsByClass = new Map<string, Set<string>>();
    const bgVarsByClass = new Map<string, Set<string>>();

    for (const rule of rules) {
      const cls = targetClass(rule.selector);
      if (!cls) continue;
      const colorMatch = rule.decls.color?.match(varRefPattern);
      if (colorMatch?.[1] && !colorMatch[1].startsWith("--color-")) {
        const set = textVarsByClass.get(cls) ?? new Set<string>();
        set.add(colorMatch[1]);
        textVarsByClass.set(cls, set);
      }
      const rawBg = rule.decls.background ?? rule.decls["background-color"];
      const bgMatch = rawBg?.match(varRefPattern);
      if (bgMatch?.[1] && !bgMatch[1].startsWith("--color-")) {
        const set = bgVarsByClass.get(cls) ?? new Set<string>();
        set.add(bgMatch[1]);
        bgVarsByClass.set(cls, set);
      }
    }

    for (const rule of rules) {
      const cls = targetClass(rule.selector);
      const textVars = cls ? textVarsByClass.get(cls) : undefined;
      const bgVars = cls ? bgVarsByClass.get(cls) : undefined;

      let fgVar: string | null = null;
      const directColor = rule.decls.color?.match(varRefPattern)?.[1];
      if (directColor && cssVarToColorToken.has(directColor)) {
        fgVar = directColor;
      } else if (textVars) {
        for (const tv of textVars) {
          const v = rule.decls[tv]?.match(varRefPattern)?.[1];
          if (v && cssVarToColorToken.has(v)) {
            fgVar = v;
            break;
          }
        }
      }

      if (!fgVar) continue;
      const fgToken = cssVarToColorToken.get(fgVar);
      if (!fgToken || isDisabledRule(rule.selector, fgToken)) continue;

      let bgVar: string | null = null;
      const rawBg = rule.decls.background ?? rule.decls["background-color"];
      const directBg = rawBg?.match(varRefPattern)?.[1];
      if (directBg && cssVarToColorToken.has(directBg)) {
        bgVar = directBg;
      } else if (bgVars) {
        for (const bv of bgVars) {
          const v = rule.decls[bv]?.match(varRefPattern)?.[1];
          if (v && cssVarToColorToken.has(v)) {
            bgVar = v;
            break;
          }
        }
      }

      if (bgVar) {
        const key = `${file}::${rule.selector}`;
        if (key in generatedPairExemptions) continue;
        const bgToken = cssVarToColorToken.get(bgVar);
        if (!bgToken) continue;
        const minimum = isMarkRule(rule.selector, fgToken)
          ? markContrastMinimum
          : textContrastMinimum;
        generatedPairs.push([`${file} ${rule.selector}`, fgToken, bgToken, minimum]);
      } else {
        foregroundOnlyRules.push({ file, selector: rule.selector, foreground: fgToken });
      }
    }
  }

  return { generatedPairs, foregroundOnlyRules };
}

const componentCssFiles = readdirSync(componentsDirectory)
  .filter((name) => name.endsWith(".css"))
  .sort()
  .map((name) => [name, readFileSync(join(componentsDirectory, name), "utf8")] as const);

const { generatedPairs, foregroundOnlyRules } = extractCssContrastData(componentCssFiles);

// Pairs the CSS cannot show in a single rule: backgrounds inherited from a parent surface,
// `background: transparent`, focus rings, strokes against outer surfaces, and state rules
// that override only background while inheriting text colour from their base rule.
const surfaces = ["surface", "canvas", "subtle", "hover", "selected"] as const;
const categories = Array.from({ length: 10 }, (_, index) => index + 1);
const statuses = [
  "neutral",
  "info",
  "success",
  "attention",
  "warning",
  "danger",
] as const;

const inheritedPairs: readonly ContrastPair[] = [
  // Button hover/pressed states that inherit --vps-button-text from base variant rule
  text("primary hover", "accent.on", "accent.hover"),
  text("primary pressed", "accent.on", "accent.pressed"),
  text("secondary hover", "text.primary", "bg.hover"),
  text("secondary pressed", "text.primary", "bg.pressed"),
  text("ghost on surface", "text.secondary", "bg.surface"),
  text("ghost on canvas", "text.secondary", "bg.canvas"),
  text("ghost on subtle", "text.secondary", "bg.subtle"),
  text("danger hover", "status.danger.text", "status.danger.hover"),
  text("danger pressed", "status.danger.text", "status.danger.pressed"),
  text("tooltip 'then'", "text.muted", "bg.overlay"),
  mark("focus ring on surface", "focus.ring", "bg.surface"),
  mark("focus ring on canvas", "focus.ring", "bg.canvas"),
  mark("focus ring on subtle", "focus.ring", "bg.subtle"),
  mark("focus ring on overlay", "focus.ring", "bg.overlay"),
  mark("focus ring on hover", "focus.ring", "bg.hover"),
  mark("focus ring on pressed", "focus.ring", "bg.pressed"),
  mark("focus ring on selected", "focus.ring", "bg.selected"),

  // Fields, choices, menus (inherited parent backgrounds & marks)
  text("label on canvas", "text.primary", "bg.canvas"),
  text("description on surface", "text.secondary", "bg.surface"),
  text("description on canvas", "text.secondary", "bg.canvas"),
  text("placeholder on surface", "text.muted", "bg.surface"),
  text("read-only value on subtle", "text.primary", "bg.subtle"),
  text("error message on surface", "status.danger.text", "bg.surface"),
  text("error message on canvas", "status.danger.text", "bg.canvas"),
  text("menu danger item on overlay", "status.danger.text", "bg.overlay"),
  text("menu danger item on hover", "status.danger.text", "bg.hover"),
  text("menu danger item on pressed", "status.danger.text", "bg.pressed"),
  mark("field border on surface", "border.field", "bg.surface"),
  mark("field border on canvas", "border.field", "bg.canvas"),
  mark("invalid border on surface", "status.danger.text", "bg.surface"),
  mark("leading icon / chevron on surface", "icon.muted", "bg.surface"),
  mark("menu icon / check on overlay", "icon.default", "bg.overlay"),
  mark("menu danger icon on overlay", "status.danger.icon", "bg.overlay"),
  mark("menu danger icon on hover", "status.danger.icon", "bg.hover"),
  mark("menu danger icon on pressed", "status.danger.icon", "bg.pressed"),
  mark("checkbox tick on accent", "accent.on", "accent.default"),
  mark("checkbox tick on accent hover", "accent.on", "accent.hover"),
  mark("checkbox tick on accent pressed", "accent.on", "accent.pressed"),
  mark("checked box on surface", "accent.default", "bg.surface"),
  mark("checked box on canvas", "accent.default", "bg.canvas"),
  mark("switch track on on surface", "accent.default", "bg.surface"),
  mark("switch thumb on on track", "accent.on", "accent.default"),

  // Empty state link (inherited parent surface — caught by PLT-89 A4 orphan check)
  text("empty state link on surface", "text.link", "bg.surface"),
  text("empty state link on canvas", "text.link", "bg.canvas"),
  text("empty state link on subtle", "text.link", "bg.subtle"),

  // Text link (§22.5, PLT-152); inline shares the three pairs above, and a hovered or a
  // standalone link is text.primary
  text("standalone link on surface", "text.primary", "bg.surface"),
  text("inline link on overlay", "text.link", "bg.overlay"),

  // Chips, labels, dates, tabs, sidebar, avatar, board, table (inherited parent surfaces)
  text("chip count on surface", "text.muted", "bg.surface"),
  text("chip count on hover", "text.muted", "bg.hover"),
  text("chip count on pressed", "text.muted", "bg.pressed"),
  text("chip count on selected", "text.muted", "bg.selected"),
  mark("selected chip border on surface", "border.selected", "bg.surface"),
  mark("selected chip border on canvas", "border.selected", "bg.canvas"),
  mark("selected chip hover border on surface", "accent.border", "bg.surface"),
  mark("selected chip border on selected fill", "border.selected", "bg.selected"),
  mark("remove icon on selected chip", "icon.muted", "bg.selected"),
  text("date chip text on hover", "text.secondary", "bg.hover"),
  ...(["attention", "warning"] as const).flatMap((tone) => [
    ...(["surface", "hover"] as const).map((surface) =>
      text(`${tone} date text on ${surface}`, `status.${tone}.text`, `bg.${surface}`),
    ),
    ...(["surface", "hover", "pressed"] as const).map((surface) =>
      mark(`${tone} date glyph on ${surface}`, `status.${tone}.icon`, `bg.${surface}`),
    ),
  ]),
  ...surfaces.flatMap((surface) => [
    text(`label text on ${surface}`, "text.secondary", `bg.${surface}`),
    text(`status text on ${surface}`, "text.primary", `bg.${surface}`),
    mark(`neutral label dot on ${surface}`, "icon.muted", `bg.${surface}`),
    ...categories.map((key) =>
      mark(`label dot ${key} on ${surface}`, `data.cat.${key}.fg`, `bg.${surface}`),
    ),
    ...statuses.map((tone) =>
      mark(`${tone} status dot on ${surface}`, `status.${tone}.icon`, `bg.${surface}`),
    ),
  ]),
  ...categories.flatMap((n) => [
    text(`avatar initials on colour ${n}`, "avatar.on", `avatar.${n}`),
    mark(`avatar colour ${n} on surface`, `avatar.${n}`, "bg.surface"),
  ]),
  text("sidebar item on canvas", "text.secondary", "bg.canvas"),
  text("sidebar item count on canvas", "text.muted", "bg.canvas"),
  mark("sidebar item icon on canvas", "icon.muted", "bg.canvas"),
  // A list in a panel section lies on the card (§22.5, PLT-157)
  mark("checked and current row border on a panel card", "border.field", "bg.subtle"),
  mark("selected row border on a panel card", "border.selected", "bg.subtle"),
  text("column / property muted text on subtle", "text.muted", "bg.subtle"),
  mark("row / icon muted on hover", "icon.muted", "bg.hover"),
  mark("row / icon muted on pressed", "icon.muted", "bg.pressed"),
  mark("row / icon default on surface", "icon.default", "bg.surface"),
  mark("row / icon default on selected", "icon.default", "bg.selected"),
  mark("table resizer dragged on surface", "accent.default", "bg.surface"),
  mark("table resizer dragged on hover", "accent.default", "bg.hover"),
  mark("table resizer dragged on pressed", "accent.default", "bg.pressed"),
  mark("callout info icon", "status.info.icon", "status.info.bg"),
  ...(["info", "success", "warning", "danger"] as const).flatMap((tone) => [
    text(`callout text on ${tone}`, "text.primary", `status.${tone}.bg`),
    mark(`dismiss icon on ${tone}`, "text.secondary", `status.${tone}.bg`),
    mark(`focus ring on ${tone}`, "focus.ring", `status.${tone}.bg`),
  ]),
];

/** Returns foreground tokens declared in CSS rules without a paired background that are missing from all checked pairs. */
function findUncoveredForegroundTokens(
  orphanRules: readonly ForegroundOnlyRule[],
  checkedPairs: readonly ContrastPair[],
): ForegroundOnlyRule[] {
  const covered = new Set(checkedPairs.map(([, fg]) => fg));
  return orphanRules.filter((rule) => !covered.has(rule.foreground));
}

const densities = ["comfortable", "compact"] as const;

// PLT-105 (ENG-006 §8, §20.3): non-text state indicator pairs (border, outline, ring,
// fill, stroke) across field family, choices, controls, chips, calendar and PlannerGrid.
const nonTextIndicatorPairs: readonly ContrastPair[] = [
  // Field family (TextField, Select, Combobox, MultiSelect, DurationField, DatePicker, DateRangePicker)
  mark("field rest border on surface", "border.field", "bg.surface"),
  mark("field rest border on canvas", "border.field", "bg.canvas"),
  mark("field hover border on surface", "border.field-hover", "bg.surface"),
  mark("field hover border on canvas", "border.field-hover", "bg.canvas"),
  mark("field open border on surface", "border.field-hover", "bg.surface"),
  mark("field invalid border on surface", "status.danger.text", "bg.surface"),
  mark("field focus ring on surface", "focus.ring", "bg.surface"),
  mark("field focus ring on canvas", "focus.ring", "bg.canvas"),

  // Checkbox, Radio, Switch
  mark("checkbox/radio rest border on surface", "border.field", "bg.surface"),
  mark("checkbox/radio hover border on surface", "border.field-hover", "bg.surface"),
  mark("checkbox/radio selected fill on surface", "accent.default", "bg.surface"),
  mark("checkbox/radio selected hover fill on surface", "accent.hover", "bg.surface"),
  mark("checkbox/radio selected pressed fill on surface", "accent.pressed", "bg.surface"),
  mark("checkbox/radio invalid border on surface", "status.danger.text", "bg.surface"),
  mark("checkbox/radio invalid selected dot/tick", "bg.surface", "status.danger.text"),
  mark("switch rest border on subtle", "border.field", "bg.subtle"),
  mark("switch hover border on subtle", "border.field-hover", "bg.subtle"),
  mark("switch off thumb on subtle", "text.secondary", "bg.subtle"),
  mark("switch on track on surface", "accent.default", "bg.surface"),
  mark("switch on track hover on surface", "accent.hover", "bg.surface"),
  mark("switch on track pressed on surface", "accent.pressed", "bg.surface"),

  // SegmentedControl & PercentSlider
  mark("percent slider rail border on subtle", "border.field", "bg.subtle"),
  mark("percent slider fill on subtle", "accent.default", "bg.subtle"),
  mark("percent slider thumb border on surface", "accent.default", "bg.surface"),

  // Chip buttons (SelectionChip, FilterChip)
  mark("chip selected border on surface", "border.selected", "bg.surface"),
  mark("chip selected border on selected fill", "border.selected", "bg.selected"),
  mark("chip selected hover border on surface", "accent.border", "bg.surface"),
  mark("chip focus ring on surface", "focus.ring", "bg.surface"),

  // Calendar (DatePicker & DateRangePicker)
  mark("calendar today border on overlay", "border.field-hover", "bg.overlay"),
  mark("calendar today border on range middle", "border.field-hover", "bg.selected"),
  mark("calendar selected day fill on overlay", "accent.default", "bg.overlay"),
  mark("calendar holiday cue on overlay", "status.attention.icon", "bg.overlay"),
  mark("calendar holiday cue on range middle", "status.attention.icon", "bg.selected"),
  mark("calendar holiday cue on selected day", "accent.on", "accent.default"),
  mark("calendar non-working cue on overlay", "icon.muted", "bg.overlay"),
  mark("calendar non-working cue on range middle", "icon.muted", "bg.selected"),
  mark("calendar non-working cue on selected day", "accent.on", "accent.default"),
  mark("calendar selected preset indicator on overlay", "border.selected", "bg.overlay"),
  mark(
    "calendar selected preset indicator on selected",
    "border.selected",
    "bg.selected",
  ),
  mark("calendar selected preset check icon on selected", "text.primary", "bg.selected"),

  // PlannerGrid cell states
  mark("planner cell hover border on surface", "border.field", "bg.surface"),
  mark(
    "planner cell over border on danger bg",
    "status.danger.border",
    "status.danger.bg",
  ),
  mark("planner cell tentative border on surface", "data.alloc.tentative", "bg.surface"),
  mark(
    "planner cell tentative border on low band",
    "data.alloc.tentative",
    "data.util.low",
  ),
  mark(
    "planner cell tentative border on info bg",
    "data.alloc.tentative",
    "status.info.bg",
  ),
];

/**
 * ENG-006 §22.1, the accepted exception to the 3:1 non-text rule of §20.3. These show
 * bg.pressed with no visible outline, so the fill alone is below 3:1: the selected sidebar
 * item, tab and segment; a toggle or toolbar button that is on, active or open; and the
 * current row of a List, a Table or the Inbox, whose items are List rows. The text and icon
 * step from secondary to primary where they do, and aria-current, aria-selected,
 * aria-checked, aria-pressed or aria-expanded always says it. The border.field stroke comes
 * back under prefers-contrast: more. Nothing else may use this exception.
 */
interface SelectionException {
  file: string;
  /** The rule of the state. */
  selected: string;
  /** The rule every element has, state or not. */
  rest: string;
  /** The custom property that colours the outline. */
  border: string;
  parent: string;
  /** Text that is primary at rest too has no step; the rest rule sets it. */
  text: "steps" | "always primary";
  /** A Table row has no outline of its own in forced colours unless it is current. */
  hidesRestOutline?: false;
}

const toolbarButton = {
  file: "ViewToolbar.css",
  rest: ".vps-view-toolbar .vps-button",
  border: "--vps-toggle-border",
  parent: "bg.surface",
  text: "always primary",
} as const;

const selectionException: readonly (readonly [string, SelectionException])[] = [
  [
    "sidebar item",
    {
      file: "Sidebar.css",
      selected: ".vps-sidebar__item[data-current]",
      rest: ".vps-sidebar__item",
      border: "--vps-sidebar-border",
      parent: "bg.canvas",
      text: "steps",
    },
  ],
  [
    "tab",
    {
      file: "Tabs.css",
      selected: ".vps-tab[data-selected]",
      rest: ".vps-tab",
      border: "--vps-tab-border",
      parent: "bg.surface",
      text: "steps",
    },
  ],
  [
    "segment",
    {
      file: "SegmentedControl.css",
      selected: ".vps-segmented-control__segment[data-selected]",
      rest: ".vps-segmented-control__segment",
      border: "--vps-segment-border",
      parent: "bg.subtle",
      text: "steps",
    },
  ],
  [
    "toolbar button with something active (Filter)",
    { ...toolbarButton, selected: ".vps-view-toolbar__item[data-active] .vps-button" },
  ],
  [
    "open toolbar button (Filter, Display, panel toggle)",
    {
      ...toolbarButton,
      selected: '.vps-view-toolbar .vps-button[aria-expanded="true"]',
    },
  ],
  [
    "toolbar toggle that is on (Insights)",
    {
      ...toolbarButton,
      selected: ".vps-view-toolbar .vps-view-toolbar__toggle[data-selected]",
    },
  ],
  [
    "panel toggle outside the toolbar",
    {
      ...toolbarButton,
      file: "SidePanel.css",
      selected: '.vps-button[data-panel-toggle][aria-expanded="true"]',
      rest: ".vps-button[data-panel-toggle]",
    },
  ],
  [
    "current List and Inbox row",
    {
      file: "List.css",
      selected: ".vps-list-row[data-current]",
      rest: ".vps-list-row",
      border: "--vps-row-border",
      parent: "bg.surface",
      text: "always primary",
    },
  ],
  [
    "current Table row",
    {
      file: "Table.css",
      selected: ".vps-table__row[data-current]",
      rest: ".vps-table__row",
      border: "--vps-row-stroke",
      parent: "bg.surface",
      text: "always primary",
      hidesRestOutline: false,
    },
  ],
];

const plannerBands: readonly (readonly [band: string, bg: string])[] = [
  ["empty", "bg.surface"],
  ["low", "data.util.low"],
  ["mid", "data.util.mid"],
  ["high", "data.util.high"],
  ["over", "status.danger.bg"],
  ["closed", "bg.subtle"],
  ["tentative", "status.info.bg"],
];

describe.each(selectionException)(
  "PLT-155 %s: the accepted exception of ENG-006 §22.1",
  (_name, { file, selected, rest, border, parent, text: textRule, hidesRestOutline }) => {
    const css = readComponentCss(file);

    it("has no visible outline at rest and keeps the border's width", () => {
      const rule = ruleDeclarations(css, selected, { stripMedia: true });
      const outline =
        rule.get(border) ?? ruleDeclarations(css, rest, { stripMedia: true }).get(border);
      expect(outline).toBe("transparent");
      expect(rule.has("border")).toBe(false);
      expect(rule.has("border-width")).toBe(false);
      expect(rule.has("font-weight")).toBe(false);
    });

    it("brings the border.field stroke back for more contrast, at 3:1", () => {
      const more = mediaBlock(css, "(prefers-contrast: more)");
      expect(ruleDeclarations(more, selected).get(border)).toBe(
        "var(--color-border-field)",
      );
      for (const theme of ["light", "dark"] as const) {
        const values: Record<string, string> = resolvedThemes[theme];
        expect(
          contrastRatio(
            values["color.border.field"] ?? "",
            values[`color.${parent}`] ?? "",
          ),
          `${theme} border.field on ${parent}`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);
      }
    });

    it("has an outline in a system colour in forced colours, and only when selected", () => {
      const forced = mediaBlock(css, "(forced-colors: active)");
      expect(ruleDeclarations(forced, selected).get(border)).toBe("Highlight");
      if (hidesRestOutline === false) {
        expect(() => ruleDeclarations(forced, rest)).toThrow();
      } else {
        expect(ruleDeclarations(forced, rest).get(border)).toBe("Canvas");
      }
    });

    it("has primary text, at 4.5:1 on the pressed fill", () => {
      for (const theme of ["light", "dark"] as const) {
        const values: Record<string, string> = resolvedThemes[theme];
        expect(
          contrastRatio(
            values["color.text.primary"] ?? "",
            values["color.bg.pressed"] ?? "",
          ),
        ).toBeGreaterThanOrEqual(textContrastMinimum);
      }
      const bodies = (selector: string) =>
        ruleBodies(css, selector, { stripMedia: true });
      expect(bodies(selected)).toContain("var(--color-bg-pressed)");
      if (textRule === "steps") {
        expect(css).toContain("var(--color-text-secondary)");
        expect(bodies(selected)).toContain("var(--color-text-primary)");
      } else {
        const own = bodies(selected);
        expect(own.includes("--color-text") ? own : bodies(rest)).toContain(
          "var(--color-text-primary)",
        );
      }
    });
  },
);

describe.each(["light", "dark"] as const)(
  "PLT-105 non-text state indicator contrast, %s",
  (theme) => {
    const values: Record<string, string> = resolvedThemes[theme];

    it.each(nonTextIndicatorPairs)("%s", (_name, foreground, background, minimum) => {
      for (const _density of densities) {
        const ratio = contrastRatio(
          values[`color.${foreground}`] ?? "",
          values[`color.${background}`] ?? "",
        );
        expect(
          ratio,
          `${theme} ${_density} ${foreground} on ${background}`,
        ).toBeGreaterThanOrEqual(minimum);
      }
    });

    it.each(plannerBands)("planner selected ring on %s band", (_band, bg) => {
      for (const _density of densities) {
        const ring = values["color.border.selected"] ?? "";
        const gap = values["color.bg.canvas"] ?? "";
        const bandBg = values[`color.${bg}`] ?? "";
        expect(
          contrastRatio(ring, gap),
          `${theme} ${_density} two-tone ring inner/gap contrast`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);
        const effectiveRatio = Math.max(
          contrastRatio(ring, bandBg),
          contrastRatio(gap, bandBg),
        );
        expect(
          effectiveRatio,
          `${theme} ${_density} two-tone ring (border.selected + bg.canvas) on ${bg}`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);
      }
    });
  },
);

describe.each(["light", "dark"] as const)(
  "PLT-89 A4 generated CSS contrast pairs, %s",
  (theme) => {
    const values: Record<string, string> = resolvedThemes[theme];

    it("extracts component CSS rules with both foreground and background tokens", () => {
      expect(generatedPairs.length).toBeGreaterThan(40);
    });

    it.each(generatedPairs)("%s", (_name, foreground, background, minimum) => {
      // Colour tokens are theme-scoped (identical across densities); verify each density explicitly.
      for (const _density of densities) {
        const ratio = contrastRatio(
          values[`color.${foreground}`] ?? "",
          values[`color.${background}`] ?? "",
        );
        expect(
          ratio,
          `${theme} ${_density} ${foreground} on ${background}`,
        ).toBeGreaterThanOrEqual(minimum);
      }
    });
  },
);

describe.each(["light", "dark"] as const)(
  "PLT-89 A4 inherited-background contrast pairs, %s",
  (theme) => {
    const values: Record<string, string> = resolvedThemes[theme];

    it.each(inheritedPairs)("%s", (_name, foreground, background, minimum) => {
      const ratio = contrastRatio(
        values[`color.${foreground}`] ?? "",
        values[`color.${background}`] ?? "",
      );
      expect(ratio, `${theme} ${foreground} on ${background}`).toBeGreaterThanOrEqual(
        minimum,
      );
    });
  },
);

describe("PLT-89 A4 / A6 contrast guard completeness and self-tests", () => {
  it("covers every component CSS rule that declares a non-disabled foreground colour token", () => {
    const allChecked = [...generatedPairs, ...inheritedPairs];
    const uncovered = findUncoveredForegroundTokens(foregroundOnlyRules, allChecked);
    expect(uncovered).toEqual([]);
  });

  it("fails on a deliberately bad CSS contrast pair and an uncovered foreground token (self-test)", () => {
    const badCss = `
      .vps-bad-contrast {
        color: var(--color-bg-surface);
        background: var(--color-bg-subtle);
      }
      .vps-orphan-fg {
        color: var(--color-status-success-text);
      }
    `;
    const parsed = extractCssContrastData([["Bad.css", badCss]]);
    expect(parsed.generatedPairs).toHaveLength(1);
    const [firstPair] = parsed.generatedPairs;
    if (!firstPair) throw new Error("Expected a generated contrast pair");
    const [, fg, bg, min] = firstPair;
    const lightValues: Record<string, string> = resolvedThemes.light;
    const lightRatio = contrastRatio(
      lightValues[`color.${fg}`] ?? "",
      lightValues[`color.${bg}`] ?? "",
    );
    expect(lightRatio).toBeLessThan(min);

    const uncovered = findUncoveredForegroundTokens(parsed.foregroundOnlyRules, [
      ...parsed.generatedPairs,
    ]);
    expect(uncovered).toEqual([
      {
        file: "Bad.css",
        selector: ".vps-orphan-fg",
        foreground: "status.success.text",
      },
    ]);
  });
});

// PLT-66. The scrim carries no text, so it has no text pair. It must stay a translucent
// colour (a solid one would hide the page it dims); the panel edge is the hairline border
// and elevation 3, not a fill difference, which the tests in palette.test.tsx check.
describe.each(["light", "dark"] as const)("PLT-66 scrim, %s", (theme) => {
  const values: Record<string, string> = resolvedThemes[theme];

  it("is a translucent colour, the only one behind a modal (§5)", () => {
    expect(values["color.bg.scrim"]).toMatch(/^rgb\(\d+ \d+ \d+ \/ \d+%\)$/);
  });
});
