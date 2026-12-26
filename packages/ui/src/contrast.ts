// WCAG 2.2 contrast: the maths and the pairs of ENG-006 §8 and §22.4. Pure: callers pass
// resolved hex values. Used by the token tests and by the docs.

export interface ContrastPair {
  /** Semantic colour names without the `color.` prefix, such as `text.muted`. */
  foreground: string;
  background: string;
  minimum: number;
}

/** The §8 minimum for text, and for marks such as outlines and focus rings. */
export const textContrastMinimum = 4.5;
export const markContrastMinimum = 3;

const surfaces = ["surface", "subtle", "canvas"];
const avatarColours = Array.from({ length: 10 }, (_, index) => `avatar.${index + 1}`);

const pair = (foreground: string, background: string, minimum: number): ContrastPair => ({
  foreground,
  background,
  minimum,
});

/** Every pair that must reach its minimum in both themes. */
export const contrastPairs: readonly ContrastPair[] = [
  ...["primary", "secondary", "muted"].flatMap((text) =>
    surfaces.map((bg) => pair(`text.${text}`, `bg.${bg}`, textContrastMinimum)),
  ),
  pair("text.muted", "bg.selected", textContrastMinimum),
  pair("text.muted", "bg.pressed", textContrastMinimum),
  pair("text.link", "bg.surface", textContrastMinimum),
  pair("accent.on", "accent.default", textContrastMinimum),
  pair("text.primary", "data.util.low", textContrastMinimum),
  pair("text.primary", "data.util.mid", textContrastMinimum),
  pair("text.inverse", "data.util.high", textContrastMinimum),
  ...["neutral", "info", "success", "attention", "warning", "danger"].map((status) =>
    pair(`status.${status}.text`, `status.${status}.bg`, textContrastMinimum),
  ),
  ...["border.field", "focus.ring"].flatMap((mark) =>
    surfaces.map((bg) => pair(mark, `bg.${bg}`, markContrastMinimum)),
  ),
  // §22.4: white initials on every avatar colour, and every circle on the sheet.
  ...avatarColours.flatMap((avatar) => [
    pair("avatar.on", avatar, textContrastMinimum),
    pair(avatar, "bg.surface", markContrastMinimum),
  ]),
];

/** Shown but not required: `text.disabled` is for inactive controls only (§3.2). */
export const exemptContrastPairs: readonly Omit<ContrastPair, "minimum">[] = surfaces.map(
  (bg) => ({ foreground: "text.disabled", background: `bg.${bg}` }),
);

/** Relative luminance of an opaque `#RRGGBB` colour. */
export function luminance(hex: string): number {
  const match = /^#([0-9A-F]{6})$/i.exec(hex);
  if (!match) throw new Error(`Contrast needs an opaque colour, got "${hex}"`);
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((start) => {
    const channel = Number.parseInt((match[1] ?? "").slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of two opaque `#RRGGBB` colours, from 1 to 21. */
export function contrastRatio(first: string, second: string): number {
  const [lighter = 0, darker = 0] = [first, second].map(luminance).sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}
