// Foundations / Density (PLT-43). The table shows both densities; the examples are
// sized by token variables, so they change with the toolbar.
import { color, defaultDensity, radius, size, space, type } from "@vps/ui";
import { resolvedDensities } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import { buildDensityData, type DensityValues } from "./foundation-data";
import { hairline, Page, Section, textStyle, TokenTable } from "./foundation-page";

const row: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: space["8"],
  padding: `0 ${space["12"]}`,
  borderRadius: radius.control,
};

const local = {
  examples: {
    display: "grid",
    gap: space["24"],
    maxWidth: size.panel.peek,
  },
  caption: {
    ...textStyle(type.meta),
    margin: `0 0 ${space["6"]}`,
    color: color.text.muted,
  },
  listRow: {
    ...row,
    height: size.row.default,
    boxSizing: "border-box",
    background: color.bg.surface,
    border: hairline,
  },
  group: {
    ...row,
    ...textStyle(type["body-strong"]),
    height: size.row.group,
    background: color.bg.subtle,
  },
  nav: {
    ...row,
    height: size.nav.item,
    maxWidth: size.nav.sidebar,
    background: color.bg.pressed,
  },
  muted: { color: color.text.muted },
  title: textStyle(type["body-strong"]),
  spacer: { flex: 1 },
  avatar: {
    width: size.avatar.row,
    height: size.avatar.row,
    borderRadius: radius.pill,
    background: color.bg.pressed,
  },
  icon: {
    width: size.icon.md,
    height: size.icon.md,
    borderRadius: radius.mark,
    background: color.icon.muted,
  },
  controls: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space["12"] },
  button: {
    ...textStyle(type["body-strong"]),
    padding: `0 ${space["12"]}`,
    fontFamily: "inherit",
    color: color.text.primary,
    background: color.bg.surface,
    border: hairline,
    borderRadius: radius.pill,
  },
} satisfies Record<string, CSSProperties>;

const densityColumns = ["comfortable", "compact"] as const;

const columnTitle = (density: (typeof densityColumns)[number]) =>
  `${density === "comfortable" ? "Comfortable" : "Compact"}${
    density === defaultDensity ? " (default)" : ""
  }`;

export function DensityPage({
  densities = resolvedDensities,
}: {
  densities?: DensityValues;
}) {
  return (
    <Page title="Density">
      <Section
        id="density-tokens"
        title="Tokens"
        note="Density changes heights and padding, never the text size (§13.1)."
      >
        <TokenTable
          label="Density tokens"
          columns={densityColumns.map(columnTitle)}
          rows={buildDensityData(densities).map((token) => ({
            token: token.name,
            cells: densityColumns.map((density) => token[density]),
          }))}
        />
      </Section>

      <Section
        id="density-examples"
        title="Live examples"
        note="Change the density in the toolbar."
      >
        <div style={local.examples}>
          <div>
            <p style={local.caption}>List row, size.row.default</p>
            <div data-example="size.row.default" style={local.listRow}>
              <span style={local.muted}>NWH-131</span>
              <span style={local.title}>Draft the rollout plan</span>
              <span style={local.spacer} />
              <span style={local.muted}>Mon 14 Dec</span>
              <span aria-hidden="true" style={local.avatar} />
            </div>
          </div>
          <div>
            <p style={local.caption}>Group header, size.row.group</p>
            <div data-example="size.row.group" style={local.group}>
              <span aria-hidden="true">▾</span>
              <span>In progress</span>
              <span style={local.muted}>3</span>
            </div>
          </div>
          <div>
            <p style={local.caption}>Navigation item, size.nav.item</p>
            <div data-example="size.nav.item" style={local.nav}>
              <span aria-hidden="true" style={local.icon} />
              <span>My Work</span>
            </div>
          </div>
          <div>
            <p style={local.caption}>Controls, size.control.sm, md and lg</p>
            <div style={local.controls}>
              {(["sm", "md", "lg"] as const).map((step) => (
                <button
                  key={step}
                  type="button"
                  data-example={`size.control.${step}`}
                  style={{ ...local.button, height: size.control[step] }}
                >
                  {`Control ${step}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>
    </Page>
  );
}
