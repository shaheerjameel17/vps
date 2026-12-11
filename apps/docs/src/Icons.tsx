// Foundations / Icons (PLT-44). Search, size and colour are all tokens or registry
// names; nothing here is typed by hand.
import {
  border,
  Check,
  Copy,
  Icon,
  icons,
  PriorityIcon,
  radius,
  size,
  space,
  TaskStatusIcon,
  type,
  color,
  type IconColor,
  type IconSize,
} from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import { defaultIconColor, defaultIconSize } from "@vps/ui/internal";
import { useState, type CSSProperties } from "react";
import { hairline, Page, Section, styles, textStyle } from "./foundation-page";
import {
  buildIconGalleryData,
  copyAction,
  type CopyKind,
  type IconChoice,
} from "./icon-data";
import {
  buildPriorityRows,
  buildStatusRows,
  glyphSizes,
  type GlyphRow,
} from "./glyph-data";
import type { Values } from "./foundation-data";

const control: CSSProperties = {
  height: size.control.md,
  boxSizing: "border-box",
  padding: `0 ${space["12"]}`,
  border: `${border.width.default} solid ${color.border.field}`,
  borderRadius: radius.control,
  background: color.bg.surface,
  color: color.text.primary,
  font: "inherit",
};

const local = {
  controls: { display: "flex", flexWrap: "wrap", alignItems: "end", gap: space["24"] },
  field: { display: "grid", gap: space["4"], flex: 1, minWidth: size.nav.sidebar },
  label: { ...textStyle(type.label), color: color.text.secondary },
  search: control,
  group: { display: "flex", gap: space["12"], margin: 0, padding: 0, border: 0 },
  legend: { ...textStyle(type.label), padding: 0, color: color.text.secondary },
  choice: {
    display: "flex",
    alignItems: "center",
    gap: space["4"],
    height: size.control.md,
  },
  status: { margin: `${space["12"]} 0`, color: color.text.muted },
  grid: {
    display: "grid",
    gridTemplateColumns: `repeat(auto-fill, minmax(calc(${size.nav.sidebar} + ${space["24"]}), 1fr))`,
    gap: space["12"],
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  card: {
    display: "grid",
    gap: space["8"],
    padding: space["12"],
    border: hairline,
    borderRadius: radius.card,
    background: color.bg.surface,
  },
  tile: {
    display: "grid",
    placeItems: "center",
    height: size.control.lg,
    borderRadius: radius.control,
    background: color.bg.subtle,
  },
  // color.icon.inverse is for dark fills, so it sits on the inverse of the surface.
  tileInverse: { background: color.text.primary },
  name: { ...textStyle(type["body-strong"]), margin: 0, overflowWrap: "anywhere" },
  source: { ...textStyle(type.meta), margin: 0, color: color.text.muted },
  actions: { display: "flex", flexWrap: "wrap", gap: space["8"] },
  button: {
    ...control,
    display: "inline-flex",
    alignItems: "center",
    gap: space["4"],
    height: size.control.sm,
    padding: `0 ${space["8"]}`,
    borderColor: color.border.default,
    borderRadius: radius.pill,
    cursor: "pointer",
    ...textStyle(type.meta),
  },
  glyphs: { display: "grid", gap: space["24"] },
  glyphTable: { ...styles.table, tableLayout: "auto" },
  glyphCell: { ...styles.cell, verticalAlign: "middle" },
  glyphSample: { display: "flex", alignItems: "center", gap: space["24"] },
  glyphTokens: { ...textStyle(type.meta), color: color.text.muted },
  empty: {
    ...styles.note,
    padding: space["24"],
    border: hairline,
    borderRadius: radius.card,
  },
} satisfies Record<string, CSSProperties>;

// The Clipboard API can be refused (a frame without permission, an insecure origin), so
// a hidden field and the older copy command stand in for it.
async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const previous = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    // The field took focus; give it back so a keyboard user stays where they were.
    if (previous instanceof HTMLElement) previous.focus();
    if (!copied) throw new Error("Copy was refused");
  }
}

interface IconsPageProps {
  values?: Values;
  densityValues?: Values;
  /** Lets a story open with a search already typed. */
  initialQuery?: string;
  copy?: (text: string) => Promise<void>;
}

function Choice<Id extends string>({
  group,
  legend,
  options,
  showValue,
  value,
  onChange,
}: {
  group: string;
  legend: string;
  options: IconChoice<Id>[];
  /** Sizes are the same in both themes. Colours are not, so they show no value. */
  showValue?: boolean;
  value: Id;
  onChange: (id: Id) => void;
}) {
  return (
    <fieldset style={local.group}>
      <legend style={local.legend}>{legend}</legend>
      {options.map((option) => (
        <label key={option.id} style={local.choice}>
          <input
            type="radio"
            name={group}
            value={option.id}
            checked={option.id === value}
            onChange={() => onChange(option.id)}
          />
          <span>
            {option.id}
            {showValue ? <span style={styles.muted}> {option.value}</span> : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const glyphSection = {
  status: {
    title: "Task status icon",
    column: "Status",
    render: (id: string, size: (typeof glyphSizes)[number]) => (
      <TaskStatusIcon
        status={id as Parameters<typeof TaskStatusIcon>[0]["status"]}
        size={size}
      />
    ),
  },
  priority: {
    title: "Priority icon",
    column: "Priority",
    render: (id: string, size: (typeof glyphSizes)[number]) => (
      <PriorityIcon
        priority={id as Parameters<typeof PriorityIcon>[0]["priority"]}
        size={size}
      />
    ),
  },
} as const;

function GlyphTable({
  kind,
  rows,
}: {
  kind: keyof typeof glyphSection;
  rows: GlyphRow<string>[];
}) {
  const { title, column, render } = glyphSection[kind];
  return (
    <table style={local.glyphTable} aria-label={title}>
      <thead>
        <tr>
          <th scope="col" style={styles.headCell}>
            {column}
          </th>
          <th scope="col" style={styles.headCell}>
            Sizes (sm · md · lg)
          </th>
          <th scope="col" style={styles.headCell}>
            Tokens
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} data-glyph={`${kind}:${row.id}`}>
            <th scope="row" style={local.glyphCell}>
              {row.label}
              <br />
              <code style={styles.muted}>{row.id}</code>
            </th>
            <td style={local.glyphCell}>
              <div style={local.glyphSample}>
                {glyphSizes.map((size) => (
                  <span key={size}>{render(row.id, size)}</span>
                ))}
              </div>
            </td>
            <td style={{ ...local.glyphCell, ...local.glyphTokens }}>
              {row.tokens.join(" · ")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function IconsPage({
  values = resolvedThemes.light,
  densityValues = resolvedDensities.comfortable,
  initialQuery = "",
  copy = copyToClipboard,
}: IconsPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [iconSize, setIconSize] = useState<IconSize>(defaultIconSize);
  const [tone, setTone] = useState<IconColor>(defaultIconColor);
  const [copied, setCopied] = useState<{ key: string; message: string } | null>(null);
  const data = buildIconGalleryData(query, values, densityValues);

  async function copyFor(kind: CopyKind, name: string) {
    const action = copyAction(kind, name);
    try {
      await copy(action.text);
      setCopied({ key: `${kind}:${name}`, message: action.announcement });
    } catch {
      setCopied({ key: "", message: `Could not copy ${name}` });
    }
  }

  return (
    <Page title="Icons">
      <Section
        id="icon-gallery"
        title="Gallery"
        note="Lucide outline icons, drawn with the icon size, stroke and colour tokens. Import them from @vps/ui."
      >
        <div style={local.controls}>
          <div style={local.field}>
            <label htmlFor="icon-search" style={local.label}>
              Search icons
            </label>
            <input
              id="icon-search"
              type="search"
              value={query}
              placeholder="Name, for example arrow"
              autoComplete="off"
              spellCheck={false}
              style={local.search}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Choice
            group="icon-size"
            legend="Size"
            options={data.sizes}
            showValue
            value={iconSize}
            onChange={setIconSize}
          />
          <Choice
            group="icon-colour"
            legend="Colour"
            options={data.colours}
            value={tone}
            onChange={setTone}
          />
        </div>

        <p role="status" style={local.status}>
          {query.trim()
            ? `${data.icons.length} of ${data.total} icons match “${query.trim()}”.`
            : `${data.total} icons.`}
        </p>
        <p role="status" style={styles.muted}>
          {copied?.message ?? ""}
        </p>

        {data.icons.length === 0 ? (
          <div style={local.empty}>
            <p style={{ margin: `0 0 ${space["8"]}` }}>
              No icon is named “{query.trim()}”. Check the spelling or search for part of
              a name.
            </p>
            <button type="button" style={local.button} onClick={() => setQuery("")}>
              Clear search
            </button>
          </div>
        ) : (
          <ul aria-label="Icons" style={local.grid}>
            {data.icons.map(({ name, source }) => (
              <li key={name} data-icon={name} style={local.card}>
                <div
                  style={{
                    ...local.tile,
                    ...(tone === "inverse" ? local.tileInverse : {}),
                  }}
                >
                  <Icon icon={icons[name]} size={iconSize} color={tone} />
                </div>
                <p style={local.name}>{name}</p>
                <p style={local.source}>{source}</p>
                <div style={local.actions}>
                  {(["name", "import"] as const).map((kind) => {
                    const done = copied?.key === `${kind}:${name}`;
                    return (
                      <button
                        key={kind}
                        type="button"
                        style={local.button}
                        aria-label={`Copy ${kind} ${name}`}
                        onClick={() => void copyFor(kind, name)}
                      >
                        <Icon icon={done ? Check : Copy} size="sm" color="muted" />
                        {done ? "Copied" : `Copy ${kind}`}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        id="custom-glyphs"
        title="Custom glyphs"
        note="The Task status icon and the Priority icon, drawn by hand on a 16 unit grid with the size, stroke and colour tokens. Each state has its own shape, so colour is never the only signal. Import TaskStatusIcon and PriorityIcon from @vps/ui. Rules: ENG-006 §18."
      >
        <div style={local.glyphs}>
          <GlyphTable kind="status" rows={buildStatusRows()} />
          <GlyphTable kind="priority" rows={buildPriorityRows()} />
        </div>
      </Section>
    </Page>
  );
}
