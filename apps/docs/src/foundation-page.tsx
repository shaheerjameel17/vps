// The frame the Foundations pages of PLT-43 share. Token variables only, so each page
// follows the toolbar.
import { border, color, size, space, type } from "@vps/ui";
import type { CSSProperties, PropsWithChildren, ReactNode } from "react";

export const hairline = `${border.width.default} solid ${color.border.default}`;

export const textStyle = (style: {
  size: string;
  "line-height": string;
  weight: string;
}): CSSProperties => ({
  fontSize: style.size,
  lineHeight: style["line-height"],
  fontWeight: style.weight,
});

const heading = (style: Parameters<typeof textStyle>[0]): CSSProperties => ({
  ...textStyle(style),
  margin: `0 0 ${space["12"]}`,
});

const cell: CSSProperties = {
  height: size.row.default,
  padding: `${space["4"]} ${space["8"]}`,
  borderBottom: `${border.width.default} solid ${color.border.subtle}`,
  fontWeight: type.body.weight,
  fontVariantNumeric: "tabular-nums",
  textAlign: "left",
  overflowWrap: "anywhere",
};

export const styles = {
  page: {
    display: "grid",
    gap: space["40"],
    padding: space["24"],
    color: color.text.primary,
    fontFamily: "var(--docs-font-ui)",
    ...textStyle(type.body),
  },
  title: heading(type["title-lg"]),
  heading: heading(type.title),
  note: { margin: `0 0 ${space["12"]}`, color: color.text.muted },
  muted: { color: color.text.muted },
  numeric: { fontVariantNumeric: "tabular-nums" },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
  headCell: {
    ...textStyle(type.label),
    padding: `${space["4"]} ${space["8"]}`,
    borderBottom: hairline,
    color: color.text.muted,
    textAlign: "left",
  },
  cell,
} satisfies Record<string, CSSProperties>;

export function Page({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <main style={styles.page}>
      <header>
        <h1 style={styles.title}>{title}</h1>
        <p style={styles.note}>
          Generated from the token files. The rules are in Linear ENG-006.
        </p>
      </header>
      {children}
    </main>
  );
}

export function Section({
  id,
  title,
  note,
  children,
}: PropsWithChildren<{ id: string; title: string; note?: string }>) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} style={styles.heading}>
        {title}
      </h2>
      {note ? <p style={styles.note}>{note}</p> : null}
      {children}
    </section>
  );
}

/** A table whose first column is the token name, which heads its row. */
export function TokenTable({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: string[];
  rows: { token: string; cells: ReactNode[] }[];
}) {
  return (
    <table aria-label={label} style={styles.table}>
      <thead>
        <tr>
          {["Token", ...columns].map((column) => (
            <th key={column} scope="col" style={styles.headCell}>
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.token} data-token={row.token}>
            <th scope="row" style={styles.cell}>
              {row.token}
            </th>
            {row.cells.map((content, index) => (
              <td key={columns[index]} style={styles.cell}>
                {content}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
