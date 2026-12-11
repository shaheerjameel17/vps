// Foundations / Motion (PLT-43). Movement is declared only for people who have not
// asked for less of it; with reduced motion nothing moves.
import { color, motion, radius, size, space, type } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { type CSSProperties, useState } from "react";
import { buildMotionData, type Token, type Values } from "./foundation-data";
import { hairline, Page, Section, textStyle, TokenTable } from "./foundation-page";

const local = {
  demos: { display: "grid", gap: space["24"], maxWidth: size.panel.peek },
  name: { ...textStyle(type["body-strong"]), margin: `0 0 ${space["8"]}` },
  track: {
    padding: space["4"],
    marginBottom: space["8"],
    background: color.bg.subtle,
    borderRadius: radius.pill,
  },
  // The runner is one dot narrower than the track, so moving it by its own width
  // takes the dot from one end to the other.
  runner: { width: `calc(100% - ${size.icon.lg})` },
  dot: {
    width: size.icon.lg,
    height: size.icon.lg,
    background: color.text.secondary,
    borderRadius: radius.pill,
  },
  button: {
    ...textStyle(type["body-strong"]),
    height: size.control.md,
    padding: `0 ${space["12"]}`,
    fontFamily: "inherit",
    color: color.text.primary,
    background: color.bg.surface,
    border: hairline,
    borderRadius: radius.pill,
  },
} satisfies Record<string, CSSProperties>;

const slug = (name: string) => name.replaceAll(".", "-");

/** The demo rules. Every transition and transform sits inside `no-preference`. */
export function motionCss(easings: Token[]): string {
  const rules = easings.map(
    ({ name }) =>
      `  .motion-${slug(name)} { transition: transform ${motion.slow} var(--${slug(name)}); }`,
  );
  return [
    ".motion-reduced { display: none; }",
    "@media (prefers-reduced-motion: no-preference) {",
    ...rules,
    '  [data-moved="true"] { transform: translateX(100%); }',
    "}",
    "@media (prefers-reduced-motion: reduce) {",
    "  .motion-play { display: none; }",
    "  .motion-reduced { display: block; }",
    "}",
  ].join("\n");
}

function Demo({ easing }: { easing: Token }) {
  const [moved, setMoved] = useState(false);
  return (
    <div data-demo={easing.name}>
      <h3 style={local.name}>{easing.name}</h3>
      <div aria-hidden="true" style={local.track}>
        <div
          className={`motion-${slug(easing.name)}`}
          data-moved={moved}
          style={local.runner}
        >
          <div style={local.dot} />
        </div>
      </div>
      <button
        type="button"
        aria-label={`Play ${easing.name}`}
        className="motion-play"
        style={local.button}
        onClick={() => setMoved((was) => !was)}
      >
        Play
      </button>
    </div>
  );
}

export function MotionPage({ values = resolvedThemes.light }: { values?: Values }) {
  const { durations, easings } = buildMotionData(values);
  const rows = (tokens: Token[]) =>
    tokens.map((token) => ({ token: token.name, cells: [token.value] }));

  return (
    <Page title="Motion">
      <style>{motionCss(easings)}</style>
      <Section id="motion-durations" title="Durations">
        <TokenTable label="Durations" columns={["Value"]} rows={rows(durations)} />
      </Section>
      <Section id="motion-easings" title="Easings">
        <TokenTable label="Easings" columns={["Value"]} rows={rows(easings)} />
      </Section>
      <Section
        id="motion-demos"
        title="Demos"
        note="Each dot travels for motion.slow with its easing. With reduced motion, nothing moves."
      >
        <p className="motion-reduced">Reduced motion is on, so the demos stay still.</p>
        <div style={local.demos}>
          {easings.map((easing) => (
            <Demo key={easing.name} easing={easing} />
          ))}
        </div>
      </Section>
    </Page>
  );
}
