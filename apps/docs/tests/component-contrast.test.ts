// Contrast of every Button variant, the Tooltip and the Keycap, in both themes, by the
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
] as const;

describe.each(["light", "dark"] as const)("PLT-59 contrast, %s", (theme) => {
  const values: Record<string, string> = resolvedThemes[theme];
  it.each(pairs)("%s", (_name, foreground, background, minimum) => {
    const ratio = contrastRatio(
      values[`color.${foreground}`] ?? "",
      values[`color.${background}`] ?? "",
    );
    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });
});
