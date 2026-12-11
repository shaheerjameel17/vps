// Foundations / Radius (PLT-43).
import { color, space } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import { buildRadiusData, type Values } from "./foundation-data";
import { hairline, Page, Section, styles } from "./foundation-page";

const local = {
  shapes: {
    display: "flex",
    flexWrap: "wrap",
    gap: space["32"],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  // Wider than high, so a pill reads as a pill and not as a circle.
  shape: {
    width: `calc(${space["64"]} * 2)`,
    height: space["64"],
    marginBottom: space["8"],
    background: color.bg.subtle,
    border: hairline,
  },
  value: { display: "block", color: color.text.muted, ...styles.numeric },
} satisfies Record<string, CSSProperties>;

export function RadiusPage({ values = resolvedThemes.light }: { values?: Values }) {
  return (
    <Page title="Radius">
      <Section id="radius-shapes" title="Shapes" note="Corner radii (§14.1).">
        <ul style={local.shapes}>
          {buildRadiusData(values).map((token) => (
            <li key={token.name} data-token={token.name}>
              <div
                aria-hidden="true"
                style={{
                  ...local.shape,
                  borderRadius: `var(--${token.name.replaceAll(".", "-")})`,
                }}
              />
              {token.name}
              <span style={local.value}>{token.value}</span>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}
