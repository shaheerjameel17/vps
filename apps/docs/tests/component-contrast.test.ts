// Contrast of every Button variant, the Tooltip, the Keycap and (PLT-60) the fields, in both themes, by the
// shared module (Linear ENG-006 §8): 4.5:1 for text, 3:1 for icons and focus rings. An
// icon takes its label's colour, so the text pair covers it. Disabled text is exempt
// (§3.2) and hairlines are not required to be visible (§14.1).
import {
  contrastRatio,
  markContrastMinimum,
  resolvedThemes,
  textContrastMinimum,
} from "@vps/ui";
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
] as const;

describe.each(["light", "dark"] as const)("PLT-59 and PLT-60 contrast, %s", (theme) => {
  const values: Record<string, string> = resolvedThemes[theme];
  it.each(pairs)("%s", (_name, foreground, background, minimum) => {
    const ratio = contrastRatio(
      values[`color.${foreground}`] ?? "",
      values[`color.${background}`] ?? "",
    );
    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });
});
