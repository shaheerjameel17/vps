// Shortcut notation for Keycap and Tooltip. "G then P" is a sequence, "Mod+K" a chord.
// Pure, so the platform is an argument and tests need no browser.

export type Platform = "mac" | "other";

/** What a key shows, and the words a screen reader hears for it. */
export interface KeyFace {
  glyph: string;
  name: string;
}

export interface ShortcutKey extends KeyFace {
  /** The key as written, for tests and for styling hooks. */
  source: string;
}

/** Joins the steps of a sequence in the notation; the keycap row shows it as "then". */
export const sequenceSeparator = " then ";
const chordSeparator = "+";

const modifiers: Record<string, { mac: KeyFace; other: KeyFace }> = {
  mod: {
    mac: { glyph: "⌘", name: "Command" },
    other: { glyph: "Ctrl", name: "Control" },
  },
  cmd: { mac: { glyph: "⌘", name: "Command" }, other: { glyph: "Win", name: "Windows" } },
  shift: { mac: { glyph: "⇧", name: "Shift" }, other: { glyph: "Shift", name: "Shift" } },
  alt: { mac: { glyph: "⌥", name: "Option" }, other: { glyph: "Alt", name: "Alt" } },
  ctrl: {
    mac: { glyph: "⌃", name: "Control" },
    other: { glyph: "Ctrl", name: "Control" },
  },
};

/** The glyphs themselves are accepted as input and read the same on every platform. */
const glyphAliases: Record<string, string> = {
  "⌘": "cmd",
  "⇧": "shift",
  "⌥": "alt",
  "⌃": "ctrl",
};

const named: Record<string, KeyFace> = {
  enter: { glyph: "↵", name: "Enter" },
  return: { glyph: "↵", name: "Enter" },
  esc: { glyph: "Esc", name: "Escape" },
  escape: { glyph: "Esc", name: "Escape" },
  backspace: { glyph: "⌫", name: "Backspace" },
  delete: { glyph: "⌦", name: "Delete" },
  tab: { glyph: "⇥", name: "Tab" },
  space: { glyph: "Space", name: "Space" },
  up: { glyph: "↑", name: "Up arrow" },
  down: { glyph: "↓", name: "Down arrow" },
  left: { glyph: "←", name: "Left arrow" },
  right: { glyph: "→", name: "Right arrow" },
};

function keyFace(source: string, platform: Platform): KeyFace {
  const lookup = glyphAliases[source] ?? source.toLowerCase();
  const modifier = modifiers[lookup];
  if (modifier) return modifier[platform];
  const special = named[lookup];
  if (special) return special;
  // A letter, digit or symbol: shown upper case, spoken as it is written.
  return { glyph: source.length === 1 ? source.toUpperCase() : source, name: source };
}

/** One step of a shortcut: the keys pressed together. */
export type Chord = ShortcutKey[];

/**
 * Reads "G then P", "Mod+K" or "Shift+C" into steps of keys. Mod is ⌘ on a Mac and
 * Ctrl elsewhere.
 */
export function parseShortcut(shortcut: string, platform: Platform): Chord[] {
  return shortcut
    .split(sequenceSeparator)
    .map((step) => step.trim())
    .filter(Boolean)
    .map((step) =>
      step
        .split(chordSeparator)
        .map((source) => source.trim())
        .filter(Boolean)
        .map((source) => ({ source, ...keyFace(source, platform) })),
    );
}

/** The words for assistive technology: "Command K", "G then P". */
export function shortcutName(chords: Chord[]): string {
  return chords
    .map((chord) => chord.map((key) => key.name).join(" "))
    .join(sequenceSeparator);
}

/** Mac and iOS report themselves in one of two places; anything else is "other". */
export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const hinted = (navigator as { userAgentData?: { platform?: string } }).userAgentData
    ?.platform;
  return /mac|iphone|ipad|ipod/i.test(hinted || navigator.platform || "")
    ? "mac"
    : "other";
}
