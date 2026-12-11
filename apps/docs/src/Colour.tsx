// Foundations / Colour (PLT-42). Every value and ratio comes from @vps/ui; the page
// itself is styled with token variables, so it follows the toolbar.
import { border, color, focus, radius, size, space, type } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { markContrastMinimum } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import {
  buildColourData,
  themeNames,
  type ContrastRow,
  type ThemeValues,
} from "./colour-data";

const heading = (style: {
  size: string;
  "line-height": string;
  weight: string;
}): CSSProperties => ({
  margin: `0 0 ${space["12"]}`,
  fontSize: style.size,
  lineHeight: style["line-height"],
  fontWeight: style.weight,
});

const hairline = `${border.width.default} solid ${color.border.default}`;

const styles = {
  page: {
    display: "grid",
    gap: space["40"],
    padding: space["24"],
    color: color.text.primary,
    fontFamily: "var(--docs-font-ui)",
    fontSize: type.body.size,
    lineHeight: type.body["line-height"],
  },
  title: heading(type["title-lg"]),
  heading: heading(type.title),
  subheading: { ...heading(type.subtitle), marginTop: space["20"] },
  note: { margin: `0 0 ${space["12"]}`, color: color.text.muted },
  code: {
    fontFamily: "var(--docs-font-mono)",
    fontSize: type.mono.size,
    fontVariantNumeric: "tabular-nums",
  },
  value: {
    display: "block",
    color: color.text.muted,
    fontFamily: "var(--docs-font-mono)",
    fontSize: type.mono.size,
  },
  swatches: {
    display: "flex",
    flexWrap: "wrap",
    gap: space["12"],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  swatch: { width: `calc(${size.control.lg} * 4)`, overflowWrap: "anywhere" },
  chip: {
    height: size.control.lg,
    marginBottom: space["6"],
    border: hairline,
    borderRadius: radius.control,
  },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
  headCell: {
    padding: `${space["4"]} ${space["8"]}`,
    borderBottom: hairline,
    color: color.text.muted,
    fontSize: type.label.size,
    fontWeight: type.label.weight,
    textAlign: "left",
  },
  cell: {
    height: size.row.default,
    padding: `${space["4"]} ${space["8"]}`,
    borderBottom: `${border.width.default} solid ${color.border.subtle}`,
    fontWeight: type.body.weight,
    textAlign: "left",
    overflowWrap: "anywhere",
  },
  themed: { display: "flex", alignItems: "center", gap: space["8"] },
  // The theme's own surface sits behind the colour, so translucent values read right.
  well: { flex: "none", padding: space["4"], borderRadius: radius.control },
  dot: {
    width: size.control.md,
    height: size.control.sm,
    borderRadius: radius.mark,
  },
  sample: {
    display: "inline-block",
    minWidth: `calc(${size.control.lg} * 3)`,
    padding: `${space["4"]} ${space["8"]}`,
    borderRadius: radius.control,
  },
  badge: {
    display: "inline-block",
    padding: `0 ${space["8"]}`,
    borderRadius: radius.pill,
    fontSize: type.label.size,
    fontWeight: type.label.weight,
  },
  steps: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    margin: 0,
    padding: 0,
    listStyle: "none",
    overflowWrap: "anywhere",
  },
  step: { height: size.row.default, border: hairline, marginBottom: space["6"] },
  brand: {
    width: `calc(${size.control.lg} * 6)`,
    height: space["64"],
    marginBottom: space["6"],
    borderRadius: radius.card,
  },
} satisfies Record<string, CSSProperties>;

const verdicts = {
  pass: { label: "✓ Pass", status: color.status.success },
  fail: { label: "✕ Fail", status: color.status.danger },
  exempt: { label: "Exempt", status: color.status.neutral },
};

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const categoryTitle = (id: string) => (id === "bg" ? "Background" : capitalised(id));

function ThemedValue({ value, surface }: { value: string; surface: string | undefined }) {
  return (
    <span style={styles.themed}>
      <span aria-hidden="true" style={{ ...styles.well, background: surface }}>
        <span
          style={{
            ...styles.dot,
            display: "block",
            border: hairline,
            background: value,
          }}
        />
      </span>
      <span style={styles.code}>{value}</span>
    </span>
  );
}

/** Text pairs show text in the colour; marks show an outline in it. */
function Sample({ row }: { row: ContrastRow }) {
  const isMark = row.minimum === markContrastMinimum;
  return (
    <span
      // WCAG exempts inactive controls, and so does the a11y check.
      aria-disabled={row.result === "exempt" ? true : undefined}
      style={{
        ...styles.sample,
        background: row.backgroundValue,
        color: row.foregroundValue,
      }}
    >
      {isMark ? (
        <span
          aria-hidden="true"
          style={{
            ...styles.dot,
            display: "block",
            border: `${focus.width} solid ${row.foregroundValue}`,
          }}
        />
      ) : (
        "Sample text"
      )}
    </span>
  );
}

function ContrastTable({ theme, rows }: { theme: string; rows: ContrastRow[] }) {
  const columns = ["Sample", "Foreground", "Background", "Ratio", "Minimum", "AA"];
  return (
    <>
      <h3 id={`colour-contrast-${theme}`} style={styles.subheading}>
        {capitalised(theme)}
      </h3>
      <table aria-labelledby={`colour-contrast-${theme}`} style={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" style={styles.headCell}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const verdict = verdicts[row.result];
            return (
              <tr
                key={`${row.foreground} ${row.background}`}
                data-pair={`${theme} ${row.foreground} on ${row.background}`}
              >
                <td style={styles.cell}>
                  <Sample row={row} />
                </td>
                <th scope="row" style={styles.cell}>
                  {row.foreground}
                  <span style={styles.value}>{row.foregroundValue}</span>
                </th>
                <td style={styles.cell}>
                  {row.background}
                  <span style={styles.value}>{row.backgroundValue}</span>
                </td>
                <td style={{ ...styles.cell, ...styles.code }}>
                  {row.ratio.toFixed(2)}:1
                </td>
                <td style={{ ...styles.cell, ...styles.code }}>
                  {row.minimum === undefined ? "none" : `${row.minimum}:1`}
                </td>
                <td style={styles.cell}>
                  <span
                    style={{
                      ...styles.badge,
                      background: verdict.status.bg,
                      color: verdict.status.text,
                    }}
                  >
                    {verdict.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export function ColourPage({ themes = resolvedThemes }: { themes?: ThemeValues }) {
  const data = buildColourData(themes);
  const surfaceOf = (theme: "light" | "dark") => themes[theme]["color.bg.surface"];
  const failures = themeNames.flatMap((theme) =>
    data.contrast[theme]
      .filter((row) => row.result === "fail")
      .map((row) => `${theme} ${row.foreground} on ${row.background}`),
  );

  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>Colour</h1>
        <p style={styles.note}>
          Generated from the token files. The rules are in Linear ENG-006.
        </p>
      </header>

      <section aria-labelledby="colour-primitives">
        <h2 id="colour-primitives" style={styles.heading}>
          Primitives
        </h2>
        <p style={styles.note}>
          Raw scales. Only semantic tokens use them; components never do.
        </p>
        {data.primitives.map((family) => (
          <div key={family.id}>
            <h3 style={styles.subheading}>{capitalised(family.id)}</h3>
            <ul style={styles.swatches}>
              {family.items.map((swatch) => (
                <li key={swatch.name} data-token={swatch.name} style={styles.swatch}>
                  <div
                    aria-hidden="true"
                    style={{ ...styles.chip, background: swatch.value }}
                  />
                  {swatch.name.slice("color.".length)}
                  <span style={styles.value}>{swatch.value}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section aria-labelledby="colour-semantic">
        <h2 id="colour-semantic" style={styles.heading}>
          Semantic
        </h2>
        <p style={styles.note}>Roles for components, with their value in each theme.</p>
        {data.semantic.map((group) => (
          <div key={group.id}>
            <h3 id={`colour-semantic-${group.id}`} style={styles.subheading}>
              {categoryTitle(group.id)}
            </h3>
            <table
              aria-labelledby={`colour-semantic-${group.id}`}
              style={{ ...styles.table, tableLayout: "fixed" }}
            >
              <thead>
                <tr>
                  {["Token", "Light", "Dark"].map((column) => (
                    <th key={column} scope="col" style={styles.headCell}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {group.items.map((token) => (
                  <tr key={token.name} data-token={token.name}>
                    <th scope="row" style={styles.cell}>
                      {token.name}
                    </th>
                    {themeNames.map((theme) => (
                      <td key={theme} style={styles.cell}>
                        <ThemedValue value={token[theme]} surface={surfaceOf(theme)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <section aria-labelledby="colour-contrast">
        <h2 id="colour-contrast" style={styles.heading}>
          Contrast
        </h2>
        <p style={styles.note}>
          WCAG 2.2 AA pairs of ENG-006 §8. text.disabled is exempt: it is only for
          inactive controls (§3.2).
        </p>
        <p>
          {failures.length === 0
            ? "Every required pair passes in both themes."
            : `Failing pairs: ${failures.join("; ")}.`}
        </p>
        {themeNames.map((theme) => (
          <ContrastTable key={theme} theme={theme} rows={data.contrast[theme]} />
        ))}
      </section>

      <section aria-labelledby="colour-dark-steps">
        <h2 id="colour-dark-steps" style={styles.heading}>
          Dark layered palette
        </h2>
        <p style={styles.note}>Each step sits above the one before it (§13.3).</p>
        <ol style={styles.steps}>
          {data.darkSteps.map((step) => (
            <li key={step.name} data-step={step.name}>
              <div
                aria-hidden="true"
                style={{ ...styles.step, background: step.value }}
              />
              {step.name}
              <span style={styles.value}>{step.value}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="colour-accent">
        <h2 id="colour-accent" style={styles.heading}>
          Product accent
        </h2>
        <div
          aria-hidden="true"
          style={{ ...styles.brand, background: data.accent.brand }}
        />
        <p>
          Vulto blue <span style={styles.code}>{data.accent.brand}</span>
        </p>
        <h3 style={styles.subheading}>Use it only for</h3>
        <table aria-label="Allowed uses of the accent" style={styles.table}>
          <thead>
            <tr>
              {["Use", "Token", "Light", "Dark"].map((column) => (
                <th key={column} scope="col" style={styles.headCell}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.accent.uses.flatMap(({ use, tokens }) =>
              tokens.map((token) => (
                <tr key={token.name}>
                  <th scope="row" style={styles.cell}>
                    {use}
                  </th>
                  <td style={styles.cell}>{token.name}</td>
                  {themeNames.map((theme) => (
                    <td key={theme} style={styles.cell}>
                      <ThemedValue value={token[theme]} surface={surfaceOf(theme)} />
                    </td>
                  ))}
                </tr>
              )),
            )}
          </tbody>
        </table>
        <p>
          Do not use it for chrome, which stays neutral, or for the current row, which
          uses color.bg.pressed (§13.3, §16).
        </p>
      </section>
    </main>
  );
}
