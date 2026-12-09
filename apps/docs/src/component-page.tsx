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
import { groupTokens, type TokenUse } from "./component-data";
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
  children,
}: PropsWithChildren<{ title: string; summary: string; links: string }>) {
  return (
    <main style={base.page}>
      <header>
        <h1 style={base.title}>{title}</h1>
        <p style={local.summary}>{summary}</p>
        <p style={local.links}>{links}</p>
      </header>
      {children}
    </main>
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
export type MatrixState = (typeof matrixStates)[number];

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
export function Forced({ state, children }: PropsWithChildren<{ state: MatrixState }>) {
  const holder = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const attribute = stateAttribute[state];
    const button = holder.current?.querySelector("button");
    if (!attribute || !button) return;
    button.setAttribute(attribute, "true");
    return () => button.removeAttribute(attribute);
  }, [state]);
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
  render,
}: {
  label: string;
  rows: readonly string[];
  states?: readonly MatrixState[];
  render: (row: string, state: MatrixState) => ReactNode;
}) {
  return (
    <table aria-label={label} style={base.table}>
      <thead>
        <tr>
          <th scope="col" style={base.headCell}>
            Variant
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
                <Forced state={state}>{render(row, state)}</Forced>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
