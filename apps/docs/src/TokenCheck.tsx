// Placeholder page (PLT-40): shows that the toolbar switches change token values.
import { color, radius, size, space, type } from "@vps/ui";
import type { CSSProperties } from "react";

const swatches = [
  { name: "color.bg.canvas", value: color.bg.canvas },
  { name: "color.bg.surface", value: color.bg.surface },
  { name: "color.bg.selected", value: color.bg.selected },
  { name: "color.text.primary", value: color.text.primary },
  { name: "color.text.link", value: color.text.link },
  { name: "color.accent.default", value: color.accent.default },
];

const styles = {
  page: {
    display: "grid",
    gap: space["32"],
    padding: space["24"],
    color: color.text.primary,
    fontFamily: "var(--docs-font-ui)",
    fontSize: type.body.size,
    lineHeight: type.body["line-height"],
  },
  heading: {
    margin: `0 0 ${space["12"]}`,
    fontSize: type.subtitle.size,
    lineHeight: type.subtitle["line-height"],
    fontWeight: type.subtitle.weight,
  },
  swatches: {
    display: "flex",
    flexWrap: "wrap",
    gap: space["16"],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  swatch: {
    height: space["48"],
    marginBottom: space["6"],
    border: `1px solid ${color.border.strong}`,
    borderRadius: radius.control,
  },
  muted: { margin: 0, color: color.text.muted },
  reading: {
    margin: `0 0 ${space["4"]}`,
    fontSize: type.reading.size,
    lineHeight: type.reading["line-height"],
    fontWeight: type.reading.weight,
  },
  rows: {
    maxWidth: size.panel.peek,
    margin: `0 0 ${space["8"]}`,
    padding: space["4"],
    listStyle: "none",
    background: color.bg.subtle,
    borderRadius: radius.card,
  },
  row: {
    display: "flex",
    alignItems: "center",
    height: size.row.default,
    marginBottom: space["4"],
    padding: `0 ${space["12"]}`,
    background: color.bg.surface,
    borderRadius: radius.control,
  },
} satisfies Record<string, CSSProperties>;

export function TokenCheck() {
  return (
    <div style={styles.page}>
      <section aria-labelledby="token-check-colour">
        <h2 id="token-check-colour" style={styles.heading}>
          Colour
        </h2>
        <ul style={styles.swatches}>
          {swatches.map((swatch) => (
            <li key={swatch.name}>
              <div style={{ ...styles.swatch, background: swatch.value }} />
              {swatch.name}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="token-check-type">
        <h2 id="token-check-type" style={styles.heading}>
          Type
        </h2>
        <p style={styles.reading}>Plan the work, then see who has time for it.</p>
        <p style={styles.muted}>type.reading in Geist</p>
      </section>

      <section aria-labelledby="token-check-spacing">
        <h2 id="token-check-spacing" style={styles.heading}>
          Spacing and density
        </h2>
        <ul style={styles.rows}>
          <li style={styles.row}>First row</li>
          <li style={styles.row}>Second row</li>
          <li style={styles.row}>Third row</li>
        </ul>
        <p style={styles.muted}>
          Rows are size.row.default high, with space.12 side padding and a space.4 gap.
        </p>
      </section>
    </div>
  );
}
