// The frame the component pages of PLT-59 share (Linear ENG-006 §6: purpose, anatomy,
// variants, states, keyboard, accessibility, do and don't, tokens used). Token
// variables only, so every page follows the toolbar theme and density.
import { border, color, radius, size, space, type } from "@vps/ui";
import {
  type CSSProperties,
  type PropsWithChildren,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import { groupTokens, tokensUsedIn, type TokenUse } from "./component-data";
import { hairline, Section, styles as base, textStyle } from "./foundation-page";

export { Section };

const local = {
  summary: { margin: `0 0 ${space["8"]}`, maxWidth: size.overlay["dialog-lg"] },
  links: { margin: 0, color: color.text.muted, ...textStyle(type.meta) },
  list: { margin: 0, paddingLeft: space["20"], display: "grid", gap: space["6"] },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space["12"],
    marginBottom: space["16"],
  },
  rowLabel: {
    ...textStyle(type.label),
    flex: `0 0 ${size.column.label}`,
    color: color.text.muted,
  },
  cell: {
    padding: `${space["16"]} ${space["12"]}`,
    borderBottom: `${border.width.default} solid ${color.border.subtle}`,
    textAlign: "center",
    verticalAlign: "middle",
  },
  pair: {
    display: "grid",
    gridTemplateColumns: `repeat(auto-fit, minmax(${size.column.label}, 1fr))`,
    gap: space["16"],
  },
  card: {
    display: "grid",
    gap: space["8"],
    alignContent: "start",
    padding: space["16"],
    border: hairline,
    borderRadius: radius.card,
  },
  cardTitle: { ...textStyle(type["body-strong"]), margin: 0 },
  code: {
    margin: `${space["8"]} 0 0`,
    padding: space["12"],
    overflowX: "auto",
    color: color.text.secondary,
    background: color.bg.subtle,
    border: hairline,
    borderRadius: radius.control,
    fontFamily: type.mono.family,
    fontSize: type.mono.size,
    lineHeight: type.mono["line-height"],
  },
  stage: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space["16"],
    padding: space["24"],
    border: hairline,
    borderRadius: radius.card,
    background: color.bg.surface,
  },
} satisfies Record<string, CSSProperties>;

export function ComponentPage({
  title,
  summary,
  links,
  outerLandmark = true,
  children,
}: PropsWithChildren<{
  title: string;
  summary: string;
  links: string;
  /** Set false when the page embeds a pattern that renders its own `<main>` landmark. */
  outerLandmark?: boolean;
}>) {
  const Tag = outerLandmark ? "main" : "div";
  const HeaderTag = outerLandmark ? "header" : "div";
  return (
    <Tag style={base.page}>
      <HeaderTag>
        <h1 style={base.title}>{title}</h1>
        <p style={local.summary}>{summary}</p>
        <p style={local.links}>{links}</p>
      </HeaderTag>
      {children}
    </Tag>
  );
}

export function BulletList({ items }: { items: ReactNode[] }) {
  return (
    <ul style={local.list}>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** A labelled row of specimens, such as one variant at every size. */
export function SpecimenRow({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <div style={local.row}>
      <span style={local.rowLabel}>{label}</span>
      {children}
    </div>
  );
}

/** Gives a field a width, as a form would; a field fills the width it is given. */
export function FieldFrame({ children }: PropsWithChildren) {
  return (
    <div style={{ inlineSize: size.overlay["dialog-sm"], maxInlineSize: "100%" }}>
      {children}
    </div>
  );
}

export function Stage({ children }: PropsWithChildren) {
  return <div style={local.stage}>{children}</div>;
}

export function Code({ children }: { children: string }) {
  return <pre style={local.code}>{children}</pre>;
}

export function SimpleTable({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: string[];
  rows: ReactNode[][];
}) {
  return (
    <table aria-label={label} style={base.table}>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col" style={base.headCell}>
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, index) => (
          <tr key={index}>
            {cells.map((content, column) => (
              <td key={columns[column]} style={base.cell}>
                {content}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DoDont({
  doItems,
  dontItems,
}: {
  doItems: ReactNode[];
  dontItems: ReactNode[];
}) {
  return (
    <div style={local.pair}>
      <section style={local.card} aria-labelledby="do-heading">
        <h3 id="do-heading" style={local.cardTitle}>
          Do
        </h3>
        <BulletList items={doItems} />
      </section>
      <section style={local.card} aria-labelledby="dont-heading">
        <h3 id="dont-heading" style={local.cardTitle}>
          Don&apos;t
        </h3>
        <BulletList items={dontItems} />
      </section>
    </div>
  );
}

/** The tokens a component reads, grouped by family, each with its CSS property. */
export function TokensUsed({ uses }: { uses: TokenUse[] }) {
  return (
    <SimpleTable
      label="Tokens used"
      columns={["Family", "Tokens"]}
      rows={[...groupTokens(uses)].map(([family, tokens]) => [
        family,
        tokens.map((token) => token.name).join(", "),
      ])}
    />
  );
}

export const matrixStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "disabled",
  "loading",
] as const;

/** The states of the form controls (PLT-60): the button's, minus loading, plus these. */
export const fieldStates = [
  "default",
  "hover",
  "focus-visible",
  "invalid",
  "read-only",
  "disabled",
] as const;
export const choiceStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "invalid",
  "disabled",
] as const;
/** The states of a chip (PLT-61): the button's, without loading. */
export const chipStates = [
  "default",
  "hover",
  "pressed",
  "focus-visible",
  "disabled",
] as const;
export type MatrixState =
  | (typeof matrixStates)[number]
  | (typeof fieldStates)[number]
  | (typeof choiceStates)[number];

/** The data attribute React Aria writes for a state, which the stylesheet reads. */
const stateAttribute: Partial<Record<MatrixState, string>> = {
  hover: "data-hovered",
  pressed: "data-pressed",
  "focus-visible": "data-focus-visible",
};

/**
 * Holds a button in a state the pointer is not producing, so the matrix can show hover,
 * pressed and focus-visible side by side. It sets the same attribute React Aria sets,
 * so the stylesheet that is shown is the stylesheet that ships.
 */
export function Forced({
  state,
  target = "button",
  children,
}: PropsWithChildren<{ state: MatrixState; target?: string }>) {
  const holder = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const attribute = stateAttribute[state];
    const element = holder.current;
    if (!attribute || !element) return;
    const apply = () => element.querySelector(target)?.setAttribute(attribute, "true");
    apply();
    // A collection component such as a tag group draws its items after the first pass, so
    // the target may not exist yet: set the attribute again whenever the markup changes.
    const observer = new MutationObserver(apply);
    observer.observe(element, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      element.querySelector(target)?.removeAttribute(attribute);
    };
  }, [state, target]);
  return (
    <span ref={holder} data-forced={state} style={{ display: "inline-flex" }}>
      {children}
    </span>
  );
}

/** Rows of specimens by the six states of ENG-006 §6 that React Aria exposes. */
export function StateMatrix({
  label,
  rows,
  states = matrixStates,
  rowHeading = "Variant",
  target,
  render,
}: {
  label: string;
  rows: readonly string[];
  states?: readonly MatrixState[];
  /** The heading of the first column. */
  rowHeading?: string;
  /** The element that carries React Aria's state attributes; a button unless given. */
  target?: string;
  render: (row: string, state: MatrixState) => ReactNode;
}) {
  return (
    <table aria-label={label} style={base.table}>
      <thead>
        <tr>
          <th scope="col" style={base.headCell}>
            {rowHeading}
          </th>
          {states.map((state) => (
            <th key={state} scope="col" style={{ ...base.headCell, textAlign: "center" }}>
              {state}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row} data-row={row}>
            <th scope="row" style={{ ...base.cell, ...textStyle(type.label) }}>
              {row}
            </th>
            {states.map((state) => (
              <td key={state} data-state={state} style={local.cell}>
                <Forced state={state} target={target}>
                  {render(row, state)}
                </Forced>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The usage page of a form control (PLT-60), in the PLT-59 format: purpose, anatomy,
 * variants, states, keyboard, accessibility, do and don't, tokens used. The live controls
 * are the Playground story of the same component.
 */
export function UsagePage({
  title,
  summary,
  links,
  outerLandmark,
  purpose,
  purposeNote,
  anatomy,
  variantsNote,
  variants,
  statesNote,
  states,
  keyboard,
  accessibility,
  doItems,
  dontItems,
  stylesheets,
}: {
  title: string;
  summary: string;
  links: string;
  outerLandmark?: boolean;
  purposeNote: string;
  purpose: ReactNode;
  anatomy: [string, string][];
  variantsNote: string;
  variants: ReactNode;
  statesNote: string;
  states: ReactNode;
  keyboard: [string, string][];
  accessibility: ReactNode[];
  doItems: ReactNode[];
  dontItems: ReactNode[];
  stylesheets: string[];
}) {
  return (
    <ComponentPage
      title={title}
      summary={summary}
      links={links}
      outerLandmark={outerLandmark}
    >
      {outerLandmark === false ? (
        <div>
          <h2 id="purpose" style={base.heading}>
            Purpose
          </h2>
          <p style={base.note}>{purposeNote}</p>
          <Stage>{purpose}</Stage>
        </div>
      ) : (
        <Section id="purpose" title="Purpose" note={purposeNote}>
          <Stage>{purpose}</Stage>
        </Section>
      )}
      <Section id="anatomy" title="Anatomy">
        <SimpleTable label="Anatomy" columns={["Part", "What it is"]} rows={anatomy} />
      </Section>
      <Section id="variants" title="Variants" note={variantsNote}>
        {variants}
      </Section>
      <Section id="states" title="States" note={statesNote}>
        {states}
      </Section>
      <Section
        id="controls"
        title="Live controls"
        note="Open the Playground story of this component and change every property in the Controls panel."
      />
      <Section id="keyboard" title="Keyboard">
        <SimpleTable label="Keyboard" columns={["Key", "Does"]} rows={keyboard} />
      </Section>
      <Section id="accessibility" title="Accessibility">
        <BulletList items={accessibility} />
      </Section>
      <Section id="do-dont" title="Do and don't">
        <DoDont doItems={doItems} dontItems={dontItems} />
      </Section>
      <Section id="tokens" title="Tokens used">
        <TokensUsed uses={tokensUsedIn(...stylesheets)} />
      </Section>
    </ComponentPage>
  );
}

/** The surfaces a static label sits on in lists, rows, panels and boards (ENG-006 §3.2). */
export const labelSurfaces = [
  "surface",
  "canvas",
  "subtle",
  "hover",
  "selected",
] as const;

/**
 * Rows of specimens on each surface, for the static components (PLT-61) that have no
 * hover, press or focus state: what changes is the surface behind them.
 */
export function SurfaceMatrix({
  label,
  rows,
  rowHeading = "Variant",
  render,
}: {
  label: string;
  rows: readonly string[];
  rowHeading?: string;
  render: (row: string) => ReactNode;
}) {
  return (
    <table aria-label={label} style={base.table}>
      <thead>
        <tr>
          <th scope="col" style={base.headCell}>
            {rowHeading}
          </th>
          {labelSurfaces.map((surface) => (
            <th
              key={surface}
              scope="col"
              style={{ ...base.headCell, textAlign: "center" }}
            >
              on {surface}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row} data-row={row}>
            <th scope="row" style={{ ...base.cell, ...textStyle(type.label) }}>
              {row}
            </th>
            {labelSurfaces.map((surface) => (
              <td
                key={surface}
                data-surface={surface}
                style={{ ...local.cell, background: color.bg[surface] }}
              >
                {render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The same specimen in Light and Dark, one above the other on bg.surface, for a story whose
 * point is that both themes work. Each side sets data-theme itself. `children` gets the
 * theme, so names that must be unique on the page can hold it.
 */
export function ThemePair({
  children,
}: {
  children: (theme: "light" | "dark") => ReactNode;
}) {
  return (
    <div style={{ display: "grid", gap: space["16"] }}>
      {(["light", "dark"] as const).map((theme) => (
        <div
          key={theme}
          role="group"
          aria-label={`${theme} theme`}
          data-theme={theme}
          style={{
            display: "grid",
            justifyItems: "start",
            gap: space["12"],
            boxSizing: "border-box",
            maxInlineSize: "100%",
            padding: space["16"],
            color: color.text.primary,
            background: color.bg.surface,
            border: `${border.width.default} solid ${color.border.default}`,
            borderRadius: radius.card,
          }}
        >
          {children(theme)}
        </div>
      ))}
    </div>
  );
}
