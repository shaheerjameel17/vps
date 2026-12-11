// Foundations / Type (PLT-43).
import { color, radius, space, type } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import { buildTypeData, type TextStyle, type Values } from "./foundation-data";
import { hairline, Page, Section, styles, textStyle } from "./foundation-page";

const local = {
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)",
    gap: space["24"],
    alignItems: "center",
    padding: `${space["16"]} 0`,
    borderBottom: hairline,
  },
  name: { ...textStyle(type["body-strong"]), margin: 0 },
  facts: {
    display: "grid",
    gridTemplateColumns: "max-content 1fr",
    columnGap: space["12"],
    margin: `${space["4"]} 0 0`,
    color: color.text.muted,
    fontVariantNumeric: "tabular-nums",
    ...textStyle(type.meta),
  },
  fact: { margin: 0 },
  specimen: { margin: 0 },
  code: {
    ...textStyle(type.mono),
    display: "block",
    width: "fit-content",
    margin: 0,
    padding: `${space["8"]} ${space["12"]}`,
    fontFamily: "var(--docs-font-mono)",
    background: color.bg.subtle,
    border: hairline,
    borderRadius: radius.control,
  },
  keys: { display: "flex", alignItems: "center", gap: space["6"] },
  key: {
    ...textStyle(type.mono),
    padding: `0 ${space["6"]}`,
    fontFamily: "var(--docs-font-mono)",
    color: color.text.secondary,
    background: color.bg.subtle,
    border: hairline,
    borderRadius: radius.mark,
  },
  figures: {
    display: "flex",
    gap: space["48"],
    margin: 0,
    textAlign: "right",
  },
} satisfies Record<string, CSSProperties>;

// Made-up amounts: they only show how digits line up.
const figures = ["1,111.10", "8,808.80", "4,747.40"];

/** The style as the generated CSS variables describe it, so it is a live specimen. */
function specimenStyle(style: TextStyle): CSSProperties {
  const variable = (key: string) => `var(--${style.name.replaceAll(".", "-")}-${key})`;
  return {
    fontFamily: `${variable("family")}, ${
      style.mono ? "var(--docs-font-mono)" : "var(--docs-font-ui)"
    }`,
    fontSize: variable("size"),
    lineHeight: variable("line-height"),
    fontWeight: variable("weight"),
    fontVariantNumeric: variable("variant-numeric"),
  };
}

const sample = (style: TextStyle) =>
  style.mono
    ? "const free = capacity - allocated;"
    : "Plan the work, then see who has time for it. 0123456789";

function Facts({ style }: { style: TextStyle }) {
  const facts = [
    ["Family", style.family],
    ["Size", style.size],
    ["Line height", style.lineHeight],
    ["Weight", style.weight],
    ["Letter spacing", "normal"],
    ...(style.sectionTracking ? [["Section labels", style.sectionTracking]] : []),
    ...(style.tabular ? [["Figures", "tabular"]] : []),
  ];
  return (
    <dl style={local.facts}>
      {facts.map(([term, value]) => (
        <div key={term} style={{ display: "contents" }}>
          <dt>{term}</dt>
          <dd style={local.fact}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TypePage({ values = resolvedThemes.light }: { values?: Values }) {
  const data = buildTypeData(values);
  const numeric = data.find((style) => style.tabular);
  const mono = data.find((style) => style.mono);
  const families = [values["type.family.ui"], values["type.family.mono"]].map((family) =>
    (family ?? "").replaceAll('"', ""),
  );

  return (
    <Page title="Type">
      <Section
        id="type-styles"
        title="Text styles"
        note={`${families[0]} is the one face for text. ${families[1]} is only for keycaps and code (§14.4).`}
      >
        <ul style={local.list}>
          {data.map((style) => (
            <li key={style.name} data-token={style.name} style={local.item}>
              <div>
                <h3 style={local.name}>{style.name}</h3>
                <Facts style={style} />
              </div>
              <p style={{ ...local.specimen, ...specimenStyle(style) }}>
                {sample(style)}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="type-mono"
        title="Keycaps and code"
        note={`The only places for ${families[1]}, with branch names and formulas. Keys such as NWH-131 are ${families[0]}.`}
      >
        <p style={local.keys}>
          <kbd style={local.key}>G</kbd>
          <span style={styles.muted}>then</span>
          <kbd style={local.key}>P</kbd>
          <span style={{ marginLeft: space["16"] }}>
            <kbd style={local.key}>⌘</kbd> <kbd style={local.key}>K</kbd>
          </span>
        </p>
        {mono ? <code style={local.code}>{sample(mono)}</code> : null}
      </Section>

      <Section
        id="type-figures"
        title="Tabular figures"
        note="Numbers in tables, grids and metrics line up digit by digit (§4)."
      >
        {numeric ? (
          <div style={local.figures}>
            {[true, false].map((tabular) => (
              <div key={String(tabular)}>
                <h3 style={local.name}>{tabular ? numeric.name : "Proportional"}</h3>
                {figures.map((figure) => (
                  <div
                    key={figure}
                    style={{
                      ...specimenStyle(numeric),
                      fontVariantNumeric: tabular ? "tabular-nums" : "proportional-nums",
                    }}
                  >
                    {figure}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </Section>
    </Page>
  );
}
