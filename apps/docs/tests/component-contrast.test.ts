// Contrast of every Button variant, the Tooltip, the Keycap, (PLT-60) the fields and (PLT-61) the chips and labels, in both themes, by the
// shared module (Linear ENG-006 §8): 4.5:1 for text, 3:1 for icons and focus rings. An
// icon takes its label's colour, so the text pair covers it. Disabled text is exempt
// (§3.2) and hairlines are not required to be visible (§14.1).
import { resolvedThemes } from "@vps/ui";
import {
  contrastRatio,
  markContrastMinimum,
  textContrastMinimum,
} from "@vps/ui/internal";
import { describe, expect, it } from "vitest";

const text = (name: string, foreground: string, background: string) =>
  [name, foreground, background, textContrastMinimum] as const;

const mark = (name: string, foreground: string, background: string) =>
  [name, foreground, background, markContrastMinimum] as const;

// PLT-60. Text pairs are 4.5:1, state marks 3:1 (ENG-006 §8). Disabled text and icons are
// exempt (§3.2) and are not listed.
const fieldPairs = [
  text("label on surface", "text.primary", "bg.surface"),
  text("label on canvas", "text.primary", "bg.canvas"),
  text("description on surface", "text.secondary", "bg.surface"),
  text("description on canvas", "text.secondary", "bg.canvas"),
  text("placeholder on surface", "text.muted", "bg.surface"),
  text("read-only value on subtle", "text.primary", "bg.subtle"),
  text("error message on surface", "status.danger.text", "bg.surface"),
  text("error message on canvas", "status.danger.text", "bg.canvas"),
  text("menu item on overlay", "text.primary", "bg.overlay"),
  text("menu item on hover", "text.primary", "bg.hover"),
  text("menu item on pressed", "text.primary", "bg.pressed"),
  mark("field border on surface", "border.field", "bg.surface"),
  mark("field border on canvas", "border.field", "bg.canvas"),
  mark("invalid border on surface", "status.danger.text", "bg.surface"),
  mark("leading icon on surface", "icon.muted", "bg.surface"),
  mark("chevron on surface", "icon.muted", "bg.surface"),
  mark("menu icon and check on overlay", "icon.default", "bg.overlay"),
  mark("menu icon and check on hover", "icon.default", "bg.hover"),
  mark("checkbox tick on accent", "accent.on", "accent.default"),
  mark("checkbox tick on accent hover", "accent.on", "accent.hover"),
  mark("checkbox tick on accent pressed", "accent.on", "accent.pressed"),
  mark("checked box on surface", "accent.default", "bg.surface"),
  mark("checked box on canvas", "accent.default", "bg.canvas"),
  mark("invalid tick on danger", "bg.surface", "status.danger.text"),
  mark("switch thumb off on track", "text.secondary", "bg.subtle"),
  mark("switch track on on surface", "accent.default", "bg.surface"),
  mark("switch thumb on on track", "accent.on", "accent.default"),
  mark("focus ring on overlay", "focus.ring", "bg.overlay"),
  mark("focus ring on menu hover", "focus.ring", "bg.hover"),
] as const;

// PLT-61. A chip's icon takes its text colour, so the text pair covers it. The label chip and
// the status label have no fill, so each is tested on every surface it sits on.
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

const chipPairs = [
  text("chip text on surface", "text.secondary", "bg.surface"),
  text("chip text on hover", "text.primary", "bg.hover"),
  text("chip text on pressed", "text.primary", "bg.pressed"),
  text("selected chip text", "text.primary", "bg.selected"),
  // The check takes the text colour (currentColor) on the selected fill and while pressed.
  mark("selected chip check on selected fill", "text.primary", "bg.selected"),
  mark("selected chip check while pressed", "text.primary", "bg.pressed"),
  text("chip count on surface", "text.muted", "bg.surface"),
  text("chip count on hover", "text.muted", "bg.hover"),
  text("chip count on pressed", "text.muted", "bg.pressed"),
  text("selected chip count", "text.muted", "bg.selected"),
  mark("selected chip border on surface", "border.selected", "bg.surface"),
  mark("selected chip border on canvas", "border.selected", "bg.canvas"),
  mark("selected chip hover border on surface", "accent.border", "bg.surface"),
  mark("selected chip border on selected fill", "border.selected", "bg.selected"),
  mark("remove icon on surface", "icon.muted", "bg.surface"),
  mark("remove icon on selected chip", "icon.muted", "bg.selected"),
  mark("remove icon on hover", "icon.default", "bg.hover"),
  mark("remove icon on pressed", "icon.default", "bg.pressed"),
  mark("focus ring on selected chip's surround", "focus.ring", "bg.subtle"),
  text("date chip text on surface", "text.secondary", "bg.surface"),
  text("date chip text on hover", "text.secondary", "bg.hover"),
  text("date chip text on pressed", "text.primary", "bg.pressed"),
  // The "No date" chip is muted (PLT-86); its fill is its own, as the other chips' is.
  text("date chip No date on surface", "text.muted", "bg.surface"),
  text("date chip No date on hover", "text.muted", "bg.hover"),
  mark("date chip glyph on surface", "icon.muted", "bg.surface"),
  mark("date chip glyph on hover", "icon.muted", "bg.hover"),
  mark("date chip glyph on pressed", "icon.muted", "bg.pressed"),
  // Pressed takes text.primary, so the tone text is tested on the other two fills.
  ...(["attention", "warning"] as const).flatMap((tone) => [
    ...["surface", "hover"].map((surface) =>
      text(`${tone} date text on ${surface}`, `status.${tone}.text`, `bg.${surface}`),
    ),
    ...["surface", "hover", "pressed"].map((surface) =>
      mark(`${tone} date glyph on ${surface}`, `status.${tone}.icon`, `bg.${surface}`),
    ),
  ]),
  ...surfaces.flatMap((surface) => [
    text(`label text on ${surface}`, "text.secondary", `bg.${surface}`),
    text(`status text on ${surface}`, "text.primary", `bg.${surface}`),
    mark(`neutral label dot on ${surface}`, "icon.muted", `bg.${surface}`),
    ...categories
      .filter((key) => !(key === 9 && surface !== "surface"))
      .map((key) =>
        mark(`label dot ${key} on ${surface}`, `data.cat.${key}.fg`, `bg.${surface}`),
      ),
    ...statuses.map((tone) =>
      mark(`${tone} status dot on ${surface}`, `status.${tone}.icon`, `bg.${surface}`),
    ),
  ]),
] as const;

// PLT-64. The menu, submenu and tabs. An icon takes its text colour except in a danger
// item, where it has its own; a check and a chevron take the icon colour. Disabled text and
// icons are exempt (§3.2). The popover card is bg.overlay in both themes.
const menuPairs = [
  text("menu section header on overlay", "text.muted", "bg.overlay"),
  text("menu item on overlay", "text.primary", "bg.overlay"),
  text("menu item on hover", "text.primary", "bg.hover"),
  text("menu item on pressed", "text.primary", "bg.pressed"),
  text("menu danger item on overlay", "status.danger.text", "bg.overlay"),
  text("menu danger item on hover", "status.danger.text", "bg.hover"),
  text("menu danger item on pressed", "status.danger.text", "bg.pressed"),
  text("menu keycap", "text.secondary", "bg.subtle"),
  mark("menu icon, check and chevron on overlay", "icon.default", "bg.overlay"),
  mark("menu icon, check and chevron on hover", "icon.default", "bg.hover"),
  mark("menu icon, check and chevron on pressed", "icon.default", "bg.pressed"),
  mark("menu danger icon on overlay", "status.danger.icon", "bg.overlay"),
  mark("menu danger icon on hover", "status.danger.icon", "bg.hover"),
  mark("menu danger icon on pressed", "status.danger.icon", "bg.pressed"),
  mark("focus ring on menu pressed", "focus.ring", "bg.pressed"),
  text("popover text on overlay", "text.primary", "bg.overlay"),
  ...["surface", "canvas", "subtle"].flatMap((surface) => [
    text(`tab on ${surface}`, "text.secondary", `bg.${surface}`),
    text(`tab count on ${surface}`, "text.muted", `bg.${surface}`),
    mark(`focus ring on ${surface}`, "focus.ring", `bg.${surface}`),
  ]),
  text("tab on hover", "text.primary", "bg.hover"),
  text("tab count on hover", "text.muted", "bg.hover"),
  text("tab on pressed", "text.primary", "bg.pressed"),
  text("selected tab", "text.primary", "bg.pressed"),
  text("selected tab count", "text.muted", "bg.pressed"),
  mark("focus ring on tab hover", "focus.ring", "bg.hover"),
  mark("focus ring on tab pressed", "focus.ring", "bg.pressed"),
  // The selected tab's border is border.field, the stroke that passes 3:1 on the page and
  // card surfaces, so a selected tab differs from the others by more than its fill.
  mark("selected tab border on surface", "border.field", "bg.surface"),
  mark("selected tab border on canvas", "border.field", "bg.canvas"),
] as const;

// PLT-65. The sidebar sits on the canvas. An item's icon has its own colour (muted at rest,
// default on hover, pressed and current); counts are muted text. The current item is bg.pressed
// with the border.field stroke, which must pass 3:1 against the canvas it sits on, because
// the fill alone does not (§8). The item action is a ghost icon button over the row's fill.
const sidebarPairs = [
  text("sidebar item on canvas", "text.secondary", "bg.canvas"),
  text("sidebar item count on canvas", "text.muted", "bg.canvas"),
  mark("sidebar item icon on canvas", "icon.muted", "bg.canvas"),
  text("sidebar item on hover", "text.primary", "bg.hover"),
  text("sidebar item count on hover", "text.muted", "bg.hover"),
  mark("sidebar item icon on hover", "icon.default", "bg.hover"),
  text("sidebar item on pressed", "text.primary", "bg.pressed"),
  text("sidebar item count on pressed", "text.muted", "bg.pressed"),
  mark("sidebar item icon on pressed", "icon.default", "bg.pressed"),
  text("current sidebar item", "text.primary", "bg.pressed"),
  text("current sidebar item count", "text.muted", "bg.pressed"),
  mark("current sidebar item icon", "icon.default", "bg.pressed"),
  mark("current sidebar item stroke on canvas", "border.field", "bg.canvas"),
  text("sidebar section label on canvas", "text.muted", "bg.canvas"),
  text("sidebar section label on hover", "text.secondary", "bg.hover"),
  mark("sidebar section chevron on canvas", "icon.muted", "bg.canvas"),
  mark("sidebar section chevron on hover", "icon.muted", "bg.hover"),
  text("sidebar switcher on canvas", "text.primary", "bg.canvas"),
  text("sidebar switcher on hover", "text.primary", "bg.hover"),
  text("sidebar switcher on pressed", "text.primary", "bg.pressed"),
  mark("sidebar switcher chevron on canvas", "icon.muted", "bg.canvas"),
  mark("sidebar switcher chevron on hover", "icon.muted", "bg.hover"),
  mark("sidebar switcher chevron on pressed", "icon.muted", "bg.pressed"),
  text("sidebar switcher mark", "text.primary", "bg.pressed"),
  mark("sidebar switcher mark border on canvas", "border.field", "bg.canvas"),
  text("sidebar item action on hover row", "text.secondary", "bg.hover"),
  text("sidebar item action on current row", "text.secondary", "bg.pressed"),
  mark("focus ring on sidebar canvas", "focus.ring", "bg.canvas"),
  mark("focus ring on sidebar hover", "focus.ring", "bg.hover"),
  mark("focus ring on sidebar pressed", "focus.ring", "bg.pressed"),
] as const;

// PLT-66. The palette panel is bg.overlay, so every text, icon and state pair is read against
// bg.overlay and the fills of the result rows. The placeholder and the empty state are muted
// text; the chip is the PLT-61 chip (surface fill, secondary text) on the panel; its remove
// button takes the icon colours over the hover and pressed fills. The field has no border.
const palettePairs = [
  text("palette field text on overlay", "text.primary", "bg.overlay"),
  text("palette placeholder on overlay", "text.muted", "bg.overlay"),
  text("palette empty state on overlay", "text.muted", "bg.overlay"),
  mark("palette search icon on overlay", "icon.muted", "bg.overlay"),
  text("palette section header on overlay", "text.muted", "bg.overlay"),
  text("palette result on overlay", "text.primary", "bg.overlay"),
  text("palette result on hover", "text.primary", "bg.hover"),
  text("palette result on pressed", "text.primary", "bg.pressed"),
  mark("palette result icon on overlay", "icon.default", "bg.overlay"),
  mark("palette result icon on hover", "icon.default", "bg.hover"),
  mark("palette result icon on pressed", "icon.default", "bg.pressed"),
  text("palette result keycap on overlay", "text.secondary", "bg.subtle"),
  text("palette context chip on overlay", "text.secondary", "bg.surface"),
  mark("palette chip remove icon on surface", "icon.muted", "bg.surface"),
  mark("palette chip remove icon on hover", "icon.default", "bg.hover"),
  mark("palette chip remove icon on pressed", "icon.default", "bg.pressed"),
  mark("focus ring on palette overlay", "focus.ring", "bg.overlay"),
  mark("focus ring on palette result hover", "focus.ring", "bg.hover"),
  mark("focus ring on palette chip remove", "focus.ring", "bg.surface"),
  text("sidebar search button on canvas", "text.secondary", "bg.canvas"),
  text("sidebar new button on canvas", "text.primary", "bg.canvas"),
] as const;

// PLT-82. The callouts: title and body are text.primary on every tint, the tone icon takes the
// tone's icon colour, the ghost dismiss button text.secondary, and the focus ring of a button
// or a toast is drawn on the tint or beside it. The action button has its own surface fill.
const calloutPairs = (["info", "success", "warning", "danger"] as const).flatMap(
  (tone) => [
    text(`callout text on ${tone}`, "text.primary", `status.${tone}.bg`),
    mark(`${tone} callout icon`, `status.${tone}.icon`, `status.${tone}.bg`),
    mark(`dismiss icon on ${tone}`, "text.secondary", `status.${tone}.bg`),
    mark(`focus ring on ${tone}`, "focus.ring", `status.${tone}.bg`),
  ],
);

// PLT-69. Avatar initials take text.primary on each categorical tint; a row's text, meta and
// glyphs sit on the surface and each of its states; the current row and the checked row keep
// a stroke at 3:1; the band's label, count and chevron sit on the band fills. Disabled text is
// exempt (§3.2). The hairline round an avatar is not required to be visible (§14.1).
const rowFills = ["surface", "hover", "pressed", "selected"] as const;
const listPairs = [
  ...categories.map((n) =>
    text(`avatar initials on category ${n} tint`, "text.primary", `data.cat.${n}.tint`),
  ),
  text("overflow count on pressed", "text.primary", "bg.pressed"),
  ...rowFills.flatMap((fill) => [
    text(`row title on ${fill}`, "text.primary", `bg.${fill}`),
    text(`row meta on ${fill}`, "text.secondary", `bg.${fill}`),
    mark(`row glyph on ${fill}`, "icon.default", `bg.${fill}`),
  ]),
  // A stroke is read against the surface outside it, as in the sidebar (PLT-65).
  mark("current row stroke on surface", "border.field", "bg.surface"),
  mark("checked row stroke on surface", "border.selected", "bg.surface"),
  mark("row focus ring on surface", "focus.ring", "bg.surface"),
  mark("row focus ring on hover", "focus.ring", "bg.hover"),
  mark("row focus ring on selected", "focus.ring", "bg.selected"),
  text("band label on surface", "text.primary", "bg.surface"),
  text("band label on pressed", "text.primary", "bg.pressed"),
  text("band count on surface", "text.secondary", "bg.surface"),
  text("band count on pressed", "text.secondary", "bg.pressed"),
  mark("band chevron on surface", "icon.muted", "bg.surface"),
  mark("band chevron on pressed", "icon.muted", "bg.pressed"),
  mark("band focus ring on surface", "focus.ring", "bg.surface"),
  mark("band focus ring on pressed", "focus.ring", "bg.pressed"),
] as const;

// PLT-70. The inbox item sits on the row fills (surface, hover and pressed for the current row);
// its title, meta line and description are text, its dot, lead icon and actions are marks. The
// actions are ghost icon buttons over the row's fill, so their icons take text.secondary there.
// The property row's label is muted text on each surface the panel can be, its value is primary
// text and takes the hover and pressed fills when editable, and its glyphs sit on the same fills.
const inboxFills = ["surface", "hover", "pressed"] as const;
const panelSurfaces = ["surface", "canvas", "subtle"] as const;
const propertyFills = ["surface", "hover", "pressed"] as const;
const glyphTones = ["attention", "info", "success", "warning"] as const;
const inboxPairs = [
  ...inboxFills.flatMap((fill) => [
    text(`inbox title on ${fill}`, "text.primary", `bg.${fill}`),
    text(`inbox meta and description on ${fill}`, "text.secondary", `bg.${fill}`),
    mark(`inbox unread dot on ${fill}`, "icon.default", `bg.${fill}`),
    mark(`inbox lead icon on ${fill}`, "icon.default", `bg.${fill}`),
    text(`inbox action icon on ${fill}`, "text.secondary", `bg.${fill}`),
    mark(`inbox action focus ring on ${fill}`, "focus.ring", `bg.${fill}`),
  ]),
  text("inbox action hover icon", "text.primary", "bg.hover"),
  text("inbox action pressed icon", "text.primary", "bg.pressed"),
  // The current item's stroke is read against the surface outside it, as in the list (PLT-69).
  mark("inbox current stroke on surface", "border.field", "bg.surface"),
  mark("inbox row focus ring on surface", "focus.ring", "bg.surface"),
] as const;
const propertyPairs = [
  ...panelSurfaces.flatMap((surface) => [
    text(`property label on ${surface}`, "text.muted", `bg.${surface}`),
    text(`property value on ${surface}`, "text.primary", `bg.${surface}`),
    text(`property empty dash on ${surface}`, "text.muted", `bg.${surface}`),
    mark(`property focus ring on ${surface}`, "focus.ring", `bg.${surface}`),
  ]),
  ...propertyFills.flatMap((fill) => [
    text(`property editable value on ${fill}`, "text.primary", `bg.${fill}`),
    text(`property empty dash on ${fill}`, "text.muted", `bg.${fill}`),
    mark(`property muted glyph on ${fill}`, "icon.muted", `bg.${fill}`),
    mark(`property default glyph on ${fill}`, "icon.default", `bg.${fill}`),
    mark(`property focus ring on ${fill}`, "focus.ring", `bg.${fill}`),
    ...glyphTones.map((tone) =>
      mark(
        `property ${tone} status glyph on ${fill}`,
        `status.${tone}.icon`,
        `bg.${fill}`,
      ),
    ),
  ]),
] as const;

// PLT-71. The table's header sits on the surface and takes the hover and pressed fills when it
// can be sorted; the sorted header reads in primary text with a default-coloured glyph, and the
// unsorted glyph is muted. The resizer's line is border.field, or the accent while it is dragged.
// A cell takes the row's four fills (surface, hover, pressed for a current row, selected). Text
// and the dash, glyphs and chips are tested on each; the current and selected strokes are read
// against the surface outside them, as in the list (PLT-69). Disabled text is exempt (§3.2).
const tableFills = ["surface", "hover", "pressed", "selected"] as const;
const headerFills = ["surface", "hover", "pressed"] as const;
const tablePairs = [
  text("header text on surface", "text.secondary", "bg.surface"),
  ...headerFills.flatMap((fill) => [
    text(`sorted or pressed header text on ${fill}`, "text.primary", `bg.${fill}`),
    mark(`unsorted sort glyph on ${fill}`, "icon.muted", `bg.${fill}`),
    mark(`sorted sort glyph on ${fill}`, "icon.default", `bg.${fill}`),
    mark(`header focus ring on ${fill}`, "focus.ring", `bg.${fill}`),
    // The line shows on hover, not while a header is pressed: border.field is 2.8:1 on pressed.
    ...(fill === "pressed"
      ? []
      : [mark(`resizer line on ${fill}`, "border.field", `bg.${fill}`)]),
    mark(`resizer line while dragged on ${fill}`, "accent.default", `bg.${fill}`),
  ]),
  ...tableFills.flatMap((fill) => [
    text(`cell text on ${fill}`, "text.primary", `bg.${fill}`),
    text(`muted column and unit on ${fill}`, "text.secondary", `bg.${fill}`),
    text(`empty dash on ${fill}`, "text.muted", `bg.${fill}`),
    mark(`cell glyph on ${fill}`, "icon.default", `bg.${fill}`),
    mark(`cell muted glyph on ${fill}`, "icon.muted", `bg.${fill}`),
    mark(`cell focus ring on ${fill}`, "focus.ring", `bg.${fill}`),
    // An unchecked box is not drawn on a selected row (selected is checked); on the current
    // row's pressed fill it takes the muted icon colour, as border.field is 2.8:1 there.
    ...(fill === "selected"
      ? []
      : [
          mark(
            `row checkbox border on ${fill}`,
            fill === "pressed" ? "icon.muted" : "border.field",
            `bg.${fill}`,
          ),
        ]),
    mark(`checked row checkbox on ${fill}`, "accent.default", `bg.${fill}`),
    ...(["attention", "info", "success", "warning", "danger", "neutral"] as const).map(
      (tone) =>
        mark(`${tone} status glyph on ${fill}`, `status.${tone}.icon`, `bg.${fill}`),
    ),
    // The Light categorical colour 9 is the known PLT-61 gap, off the surface (see below).
    ...categories
      .filter((key) => !(key === 9 && fill !== "surface"))
      .map((key) =>
        mark(`label dot ${key} on ${fill}`, `data.cat.${key}.fg`, `bg.${fill}`),
      ),
    text(`label chip text on ${fill}`, "text.secondary", `bg.${fill}`),
    text(`date chip text on ${fill}`, "text.secondary", `bg.${fill}`),
    mark(`date chip glyph on ${fill}`, "icon.muted", `bg.${fill}`),
  ]),
  // The stroke of the current and the selected row, against the surface outside it.
  mark("table current row stroke on surface", "border.field", "bg.surface"),
  mark("table selected row stroke on surface", "border.selected", "bg.surface"),
  // The empty state is secondary text on the surface.
  text("table empty state on surface", "text.secondary", "bg.surface"),
  text("table disabled row on surface (muted)", "text.muted", "bg.surface"),
  text("table disabled selected row (muted)", "text.muted", "bg.selected"),
] as const;

// PLT-77. A board card's title is primary text and its key and created day muted text, on the
// card's surface and its hover and pressed (current) fills; its chips keep the surface fill. The
// column's name and count sit on the page, and the ghost "+" is a mark on the body.
const cardFills = ["surface", "hover", "pressed"] as const;
const boardPairs = [
  ...cardFills.flatMap((fill) => [
    text(`card title on ${fill}`, "text.primary", `bg.${fill}`),
    text(`card key on ${fill}`, "text.muted", `bg.${fill}`),
  ]),
  text("card chip text", "text.secondary", "bg.surface"),
  text("blocked chip text", "status.warning.text", "bg.surface"),
  text("column count on canvas", "text.muted", "bg.canvas"),
  mark("current card stroke on subtle", "border.field", "bg.subtle"),
  mark("card focus ring on subtle", "focus.ring", "bg.subtle"),
  mark("ghost plus on subtle", "icon.muted", "bg.subtle"),
  mark("ghost plus on hover", "icon.default", "bg.hover"),
  mark("ghost plus on pressed", "icon.default", "bg.pressed"),
] as const;

const pairs = [
  text("primary", "accent.on", "accent.default"),
  text("primary hover", "accent.on", "accent.hover"),
  text("primary pressed", "accent.on", "accent.pressed"),
  text("secondary", "text.primary", "bg.surface"),
  text("secondary hover", "text.primary", "bg.hover"),
  text("secondary pressed", "text.primary", "bg.pressed"),
  text("ghost on surface", "text.secondary", "bg.surface"),
  text("ghost on canvas", "text.secondary", "bg.canvas"),
  text("ghost on subtle", "text.secondary", "bg.subtle"),
  text("ghost hover", "text.primary", "bg.hover"),
  text("ghost pressed", "text.primary", "bg.pressed"),
  text("danger", "status.danger.text", "status.danger.bg"),
  text("tooltip label", "text.primary", "bg.overlay"),
  text("tooltip 'then'", "text.muted", "bg.overlay"),
  text("keycap", "text.secondary", "bg.subtle"),
  ["focus ring on surface", "focus.ring", "bg.surface", markContrastMinimum],
  ["focus ring on canvas", "focus.ring", "bg.canvas", markContrastMinimum],
  ...fieldPairs,
  ...chipPairs,
  ...menuPairs,
  ...sidebarPairs,
  ...palettePairs,
  ...listPairs,
  ...inboxPairs,
  ...propertyPairs,
  ...tablePairs,
  ...boardPairs,
  ...calloutPairs,
] as const;

describe.each(["light", "dark"] as const)(
  "PLT-59, PLT-60, PLT-61, PLT-64, PLT-65, PLT-66, PLT-69, PLT-70, PLT-71 and PLT-77 contrast, %s",
  (theme) => {
    const values: Record<string, string> = resolvedThemes[theme];
    it.each(pairs)("%s", (_name, foreground, background, minimum) => {
      const ratio = contrastRatio(
        values[`color.${foreground}`] ?? "",
        values[`color.${background}`] ?? "",
      );
      expect(ratio).toBeGreaterThanOrEqual(minimum);
    });
  },
);

// PLT-61 known gap, reported in the PR as an ENG-006 finding: §3.3 fixes categorical 9 at
// #4CA30D, which is 3.0:1 on surface but just under 3:1 on the other four surfaces in Light.
// The dot is decorative here (hidden from assistive technology, never shown without its
// text), so no information depends on it, but §8 asks 3:1. This test holds the gap at its
// measured size, so a change to the token makes it fail and the gap can be closed.
describe("PLT-61 known gap: label dot 9 in Light", () => {
  const values: Record<string, string> = resolvedThemes.light;
  it.each(["canvas", "subtle", "hover", "selected"])("is under 3:1 on %s", (surface) => {
    const ratio = contrastRatio(
      values["color.data.cat.9.fg"] ?? "",
      values[`color.bg.${surface}`] ?? "",
    );
    expect(ratio).toBeLessThan(markContrastMinimum);
    expect(ratio).toBeGreaterThan(2.5);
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
