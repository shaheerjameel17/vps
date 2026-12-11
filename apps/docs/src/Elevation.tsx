// Foundations / Elevation (PLT-43). Each column sets data-theme itself, so Light and
// Dark are both on screen whatever the toolbar says.
import { color, radius, space, type } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import { themeNames, type ThemeValues } from "./colour-data";
import { buildElevationData, type ElevationLevel } from "./foundation-data";
import { hairline, Page, Section, textStyle } from "./foundation-page";

const local = {
  themes: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: space["16"],
  },
  // Colour is set again here, so text takes this column's theme.
  canvas: {
    display: "grid",
    alignContent: "start",
    gap: space["32"],
    padding: space["24"],
    color: color.text.primary,
    background: color.bg.canvas,
    border: hairline,
    borderRadius: radius.panel,
  },
  theme: { ...textStyle(type.subtitle), margin: 0 },
  card: { padding: space["16"], border: hairline },
  name: { ...textStyle(type["body-strong"]), margin: `0 0 ${space["8"]}` },
  facts: { margin: 0, fontVariantNumeric: "tabular-nums", ...textStyle(type.meta) },
  term: { color: color.text.muted },
  value: { margin: `0 0 ${space["4"]}`, overflowWrap: "anywhere" },
} satisfies Record<string, CSSProperties>;

const uses: Record<string, string> = {
  "elevation.1": "Raised: the content panel, peek and properties cards",
  "elevation.2": "Menus, popovers and tooltips",
  "elevation.3": "Dialogs and the command palette",
};

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// Levels 1 and 2 follow the shapes of §14; level 3 is a dialog.
const radiusOf = (name: string) => (name === "elevation.2" ? radius.card : radius.panel);

function Card({
  level,
  theme,
}: {
  level: ElevationLevel;
  theme: (typeof themeNames)[number];
}) {
  const sample = level[theme];
  const facts = [
    ["Fill", `${level.fillToken} ${sample.fill}`],
    ["Border", `${level.borderToken} ${sample.border}`],
    ["Shadow", sample.shadow],
  ];
  return (
    <div
      data-level={`${theme} ${level.name}`}
      style={{
        ...local.card,
        background: `var(--${level.fillToken.replaceAll(".", "-")})`,
        borderRadius: radiusOf(level.name),
        boxShadow: `var(--${level.name.replaceAll(".", "-")})`,
      }}
    >
      <h4 style={local.name}>{level.name}</h4>
      <p style={{ ...local.value, ...local.term }}>{uses[level.name]}</p>
      <dl style={local.facts}>
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt style={local.term}>{term}</dt>
            <dd style={local.value}>{value}</dd>
          </div>
        ))}
      </dl>
      {sample.transparent ? (
        <p style={local.facts}>
          The shadow is transparent, so the fill and border carry the edge.
        </p>
      ) : null}
    </div>
  );
}

export function ElevationPage({ themes = resolvedThemes }: { themes?: ThemeValues }) {
  const levels = buildElevationData(themes);
  return (
    <Page title="Elevation">
      <Section
        id="elevation-levels"
        title="Levels on the canvas"
        note="Elevated surfaces always have a border. Dark shows height by a lighter surface and that border, not by shadow (§5)."
      >
        <div style={local.themes}>
          {themeNames.map((theme) => (
            <div key={theme} data-theme={theme} style={local.canvas}>
              <h3 style={local.theme}>{capitalised(theme)}</h3>
              {levels.map((level) => (
                <Card key={level.name} level={level} theme={theme} />
              ))}
            </div>
          ))}
        </div>
      </Section>
    </Page>
  );
}
