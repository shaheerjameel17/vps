// Keycap (Linear ENG-006 §14.3, §14.4). A quiet key, or a row of keys for a chord or a
// sequence. No React Aria: nothing here is interactive (ADR-013 §3.4).
import { Fragment } from "react";
import { parseShortcut, sequenceSeparator, shortcutName } from "./shortcut";
import { usePlatform } from "./VultoProvider";

export interface KeycapProps {
  /**
   * The keys, as "C", "Mod+K", "Shift+C" or a sequence such as "G then P". Mod is ⌘ on
   * a Mac and Ctrl elsewhere; ⌘ ⇧ ⌥ ⌃ are accepted as they are.
   */
  keys: string;
}

/** Renders a platform-aware keyboard shortcut hint as styled keycaps. */
export function Keycap({ keys }: KeycapProps) {
  const chords = parseShortcut(keys, usePlatform());
  return (
    // The group carries the spoken name; the glyphs alone read differently by reader.
    <span className="vps-keycaps" role="group" aria-label={shortcutName(chords)}>
      {chords.map((chord, step) => (
        <Fragment key={chord.map((key) => key.source).join("+") + String(step)}>
          {step > 0 ? (
            <>
              {" "}
              <span className="vps-keycaps__then" aria-hidden="true">
                {sequenceSeparator.trim()}
              </span>{" "}
            </>
          ) : null}
          {chord.map((key, position) => (
            <Fragment key={key.source}>
              {/* A space between keys keeps the visible text readable as words ("Ctrl Shift C"),
                  which accessible-name checks compare with; flex layout ignores it. */}
              {position > 0 ? " " : null}
              <kbd className="vps-keycap" aria-hidden="true">
                {key.glyph}
              </kbd>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
