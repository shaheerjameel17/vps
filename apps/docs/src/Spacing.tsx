// Foundations / Spacing (PLT-43).
import { color, size } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import type { CSSProperties } from "react";
import { buildSpacingData, type Values } from "./foundation-data";
import { Page, Section, TokenTable } from "./foundation-page";

const bar: CSSProperties = {
  display: "block",
  height: size.icon.sm,
  background: color.text.secondary,
};

export function SpacingPage({ values = resolvedThemes.light }: { values?: Values }) {
  return (
    <Page title="Spacing">
      <Section
        id="spacing-scale"
        title="Scale"
        note="Each bar is drawn at the real width of its token."
      >
        <TokenTable
          label="Spacing scale"
          columns={["Value", "Bar"]}
          rows={buildSpacingData(values).map((token) => ({
            token: token.name,
            cells: [
              token.value,
              <span
                key="bar"
                aria-hidden="true"
                style={{
                  ...bar,
                  width: `var(--${token.name.replaceAll(".", "-")})`,
                }}
              />,
            ],
          }))}
        />
      </Section>
    </Page>
  );
}
