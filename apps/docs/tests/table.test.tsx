// The Table of PLT-71 (Linear ENG-006 §4, §5, §6, §8, §13, §14.4a, §15.1, §16). Stylesheets are
// read as text and checked rule by rule, and markup comes from the server renderer. Arrow keys,
// Home and End, Space, Shift ranges, sorting, resizing with the keyboard, the sticky header and
// column, the scroll region's tab stop, and the empty and loading states are walked through by
// the stories' play functions in a browser (ADR-013 §4); the axe run covers every story in all
// four appearance combinations.
import { day } from "../src/day";
import {
  DateCell,
  EmptyCellValue,
  LabelsCell,
  NumberCell,
  PersonCell,
  PriorityCell,
  StatusCell,
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  TableRow,
  TaskStatusCell,
  TextCell,
} from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import {
  defaultLoadingRowCount,
  defaultTableEmptyMessage,
  tableCheckColumnWidth,
  tableColumnMinWidth,
  tableFirstColumnWidth,
  tableLoadingText,
  tableNumberColumnWidth,
} from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { provided } from "./provided";

const directory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const read = (name: string) =>
  readFileSync(join(directory, name), "utf8").replaceAll(/\/\*[\s\S]*?\*\//g, "");
const tableCss = read("Table.css");
// The skeleton rows are shared with Loading state (PLT-83).
const skeletonCss = read("Skeleton.css");
const cellsCss = read("TableCells.css");

/** The declarations of every rule that lists the selector, later rules overriding earlier. */
function rule(css: string, selector: string): Map<string, string> {
  const merged = new Map<string, string>();
  let found = false;
  for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    if (
      selectors
        .split(",")
        .map((one) => one.replaceAll(/\s+/g, " ").trim())
        .includes(selector)
    ) {
      found = true;
      for (const [, name = "", value = ""] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) {
        merged.set(name, value.replaceAll(/\s+/g, " ").trim());
      }
    }
  }
  if (!found) throw new Error(`No rule for ${selector}`);
  return merged;
}
/** The stylesheet without its media queries and keyframes: the rules that always apply. */
const withoutAtRules = (css: string) =>
  css.replaceAll(/@(?:media|keyframes)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
const tableBase = withoutAtRules(tableCss);
const tableRule = (selector: string) => rule(tableBase, selector);
const cellsRule = (selector: string) => rule(cellsCss, selector);

describe("Table column widths are read from the tokens", () => {
  it("derives the minimum, the first column, the checkbox column and the number column", () => {
    const px = (name: keyof (typeof resolvedThemes)["light"]) =>
      Number.parseFloat(resolvedThemes.light[name]);
    expect(tableColumnMinWidth).toBe(px("size.column.min"));
    expect(tableFirstColumnWidth).toBe(px("size.column.label"));
    expect(tableCheckColumnWidth).toBe(px("space.48"));
    expect(tableNumberColumnWidth).toBe(px("size.column.number"));
    // ENG-006 §5: the first column of a grid is 220 wide.
    expect(tableFirstColumnWidth).toBe(220);
  });

  it("uses the same space.48 for the checkbox column's CSS width", () => {
    expect(tableRule(".vps-table-container").get("--vps-table-check-width")).toBe(
      "var(--space-48)",
    );
  });
});

describe("Table rows and header follow density (§13.1, §14.4a)", () => {
  it("makes a row size.row.default tall, the token the list row uses", () => {
    expect(tableRule(".vps-table__cell").get("block-size")).toBe(
      "var(--size-row-default)",
    );
    expect(resolvedDensities.comfortable["size.row.default"]).toBe("44px");
    expect(resolvedDensities.compact["size.row.default"]).toBe("32px");
  });

  it("makes the header size.table.header tall, in label type, with a bottom hairline", () => {
    const column = tableRule(".vps-table__column");
    expect(column.get("block-size")).toBe("var(--size-table-header)");
    expect(column.get("font-size")).toBe("var(--type-label-size)");
    expect(column.get("font-weight")).toBe("var(--type-label-weight)");
    expect(column.get("border-block-end")).toBe(
      "var(--border-width-default) solid var(--color-border-subtle)",
    );
    expect(resolvedDensities.comfortable["size.row.dense"]).toBe("32px");
    expect(resolvedDensities.compact["size.row.dense"]).toBe("28px");
  });

  it("has no divider between rows and no container border (§13.2)", () => {
    const cell = tableRule(".vps-table__cell");
    expect(cell.get("border")).toBeUndefined();
    expect(cell.get("border-block-end")).toBeUndefined();
    expect(tableRule(".vps-table-container").get("border")).toBeUndefined();
  });

  it("gives touch screens the mobile target", () => {
    expect(tableCss).toMatch(
      /@media \(pointer: coarse\)[\s\S]*block-size: var\(--size-touch\)/,
    );
  });
});

describe("Table row states match the list row (PLT-28, PLT-69)", () => {
  it("hovers and presses with the neutral fills", () => {
    expect(tableRule(".vps-table__row[data-hovered]").get("--vps-row-fill")).toBe(
      "var(--color-bg-hover)",
    );
    expect(tableRule(".vps-table__row[data-pressed]").get("--vps-row-fill")).toBe(
      "var(--color-bg-pressed)",
    );
  });

  it("makes the current row neutral: bg.pressed with the border.field stroke, no accent", () => {
    const current = tableRule(".vps-table__row[data-current]");
    expect(current.get("--vps-row-fill")).toBe("var(--color-bg-pressed)");
    expect(current.get("--vps-row-stroke")).toBe("var(--color-border-field)");
    expect([...current.values()].join(" ")).not.toMatch(/accent/);
  });

  it("makes the selected row the accent selection with its stroke", () => {
    const selected = tableRule(".vps-table__row[data-selected]");
    expect(selected.get("--vps-row-fill")).toBe("var(--color-bg-selected)");
    expect(selected.get("--vps-row-stroke")).toBe("var(--color-border-selected)");
  });

  it("shows selected and current together: the fill says selected, the stroke says current", () => {
    expect(
      tableRule(".vps-table__row[data-selected][data-current]").get("--vps-row-stroke"),
    ).toBe("var(--color-border-field)");
  });

  it("paints the fill on every cell, so a sticky cell is opaque", () => {
    expect(tableRule(".vps-table__cell").get("background")).toBe("var(--vps-row-fill)");
  });

  it("draws the stroke on the cells, as a row cannot take a border", () => {
    expect(tableRule(".vps-table__cell").get("box-shadow")).toBe("var(--vps-stroke-y)");
    expect(tableRule(".vps-table__cell:first-child").get("box-shadow")).toContain(
      "--vps-stroke-start",
    );
    expect(tableRule(".vps-table__cell:last-child").get("box-shadow")).toContain(
      "--vps-stroke-end",
    );
  });

  it("mutes a disabled row's text, not the disabled colour, to keep 4.5:1", () => {
    expect(tableRule(".vps-table__row[data-disabled]").get("--vps-row-text")).toBe(
      "var(--color-text-muted)",
    );
  });

  it("draws an unchecked box on the current row's fill in the muted icon colour (3:1)", () => {
    expect(tableCss).toMatch(
      /\.vps-table__row\[data-current\][\s\S]*?\.vps-checkbox__box \{\s*border-color: var\(--color-icon-muted\);/,
    );
  });

  it("shows focus as a ring inside the cell", () => {
    const focus = tableRule(".vps-table__cell[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("calc(var(--focus-ring-offset) * -1)");
  });
});

describe("Table header: sorting and resizing", () => {
  it("shows the sort glyph for the sorted column, and the two-way glyph on hover and focus", () => {
    expect(tableRule(".vps-table__sort:not([data-direction])").get("opacity")).toBe("0");
    expect(
      tableRule(".vps-table__column[data-hovered] .vps-table__sort").get("opacity"),
    ).toBe("1");
    expect(
      tableRule(".vps-table__column[data-focus-visible] .vps-table__sort").get("opacity"),
    ).toBe("1");
    expect(tableRule(".vps-table__sort[data-direction]").get("color")).toBe(
      "var(--color-icon-default)",
    );
    expect(tableCss).toMatch(/@media \(hover: none\)[\s\S]*opacity: 1/);
  });

  it("reads the sorted header in the primary text colour", () => {
    expect(
      tableRule(".vps-table__column[data-sort-direction]").get("--vps-column-text"),
    ).toBe("var(--color-text-primary)");
  });

  it("shows the resizer's line on hover and focus, and in the accent while it is dragged", () => {
    expect(
      tableRule(".vps-table__resizer[data-hovered] .vps-table__resizer-line").get(
        "background",
      ),
    ).toBe("var(--color-border-field)");
    expect(
      tableRule(".vps-table__resizer[data-resizing] .vps-table__resizer-line").get(
        "background",
      ),
    ).toBe("var(--color-accent-default)");
    expect(tableRule(".vps-table__resizer[data-focus-visible]").get("outline")).toBe(
      "var(--focus-ring)",
    );
    expect(tableRule(".vps-table__resizer").get("cursor")).toBe("col-resize");
  });

  it("keeps the header opaque and sticky only when asked", () => {
    const sticky = tableRule(
      ".vps-table-container[data-sticky-header] .vps-table__column",
    );
    expect(sticky.get("position")).toBe("sticky");
    expect(sticky.get("inset-block-start")).toBe("0");
    expect(tableRule(".vps-table__column").get("background")).toBe(
      "var(--vps-column-bg)",
    );
  });
});

describe("Table numbers (§4)", () => {
  it("sets a number cell in type.numeric with tabular figures", () => {
    const number = tableRule(".vps-table__cell[data-numeric]");
    expect(number.get("font-size")).toBe("var(--type-numeric-size)");
    expect(number.get("line-height")).toBe("var(--type-numeric-line-height)");
    expect(number.get("font-weight")).toBe("var(--type-numeric-weight)");
    expect(number.get("font-variant-numeric")).toBe(
      "var(--type-numeric-variant-numeric)",
    );
    expect(resolvedThemes.light["type.numeric.variant-numeric"]).toBe("tabular-nums");
    expect(resolvedThemes.dark["type.numeric.variant-numeric"]).toBe("tabular-nums");
    expect(cellsRule(".vps-table-number").get("font-variant-numeric")).toBe(
      "var(--type-numeric-variant-numeric)",
    );
  });

  it("right-aligns a number's cell, its content and its header", () => {
    expect(tableRule('.vps-table__cell[data-align="end"]').get("text-align")).toBe("end");
    expect(
      tableRule('.vps-table__cell-content[data-align="end"]').get("justify-content"),
    ).toBe("flex-end");
    expect(tableRule('.vps-table__column[data-align="end"]').get("text-align")).toBe(
      "end",
    );
    // The sort glyph goes to the left of an end-aligned label, so the label meets the figures.
    expect(
      tableRule('.vps-table__column-content[data-align="end"]').get("flex-direction"),
    ).toBe("row-reverse");
  });
});

describe("Table overflow, sticky column, empty and loading", () => {
  it("scrolls inside its container", () => {
    const container = tableRule(".vps-table-container");
    expect(container.get("overflow")).toBe("auto");
    expect(container.get("max-block-size")).toBe("100%");
    expect(tableRule(".vps-table-container:focus-visible").get("outline-offset")).toBe(
      "calc(var(--focus-ring-offset) * -1)",
    );
  });

  it("keeps the checkbox column and the first column in view when asked", () => {
    const sticky = tableRule(
      ".vps-table-container[data-sticky-column] .vps-table__column:first-child",
    );
    expect(sticky.get("position")).toBe("sticky");
    expect(sticky.get("inset-inline-start")).toBe("0");
    expect(
      tableRule(
        ".vps-table-container[data-sticky-column][data-selectable] .vps-table__column:nth-child(2)",
      ).get("inset-inline-start"),
    ).toBe("var(--vps-table-check-width)");
  });

  it("draws skeleton bars from tokens and stops the pulse for reduced motion", () => {
    const skeletonRule = (selector: string) =>
      rule(withoutAtRules(skeletonCss), selector);
    const bar = skeletonRule(".vps-skeleton-bar");
    expect(bar.get("background")).toBe("var(--color-bg-pressed)");
    expect(bar.get("animation")).toContain("var(--motion-slow)");
    expect(skeletonCss).toMatch(
      /prefers-reduced-motion: reduce\)[\s\S]*\.vps-skeleton-bar \{\s*animation: none;/,
    );
    expect(skeletonRule(".vps-skeleton-row").get("block-size")).toBe(
      "var(--size-row-default)",
    );
  });

  it("stops every transition for reduced motion", () => {
    expect(tableCss).toMatch(
      /prefers-reduced-motion: reduce\)[\s\S]*\.vps-table__cell[\s\S]*transition: none;/,
    );
  });
});

const columns = (
  <TableHeader>
    <TableColumn id="name" isRowHeader allowsSorting isResizable>
      Person
    </TableColumn>
    <TableColumn id="util" align="end" allowsSorting>
      Utilisation
    </TableColumn>
  </TableHeader>
);

describe("Table markup", () => {
  const html = renderToStaticMarkup(
    <Table
      aria-label="Capacity"
      selectionMode="multiple"
      defaultSelectedKeys={new Set(["a"])}
      sortDescriptor={{ column: "name", direction: "ascending" }}
    >
      {columns}
      <TableBody>
        <TableRow id="a" textValue="Ada Lovelace">
          <PersonCell person={{ name: "Ada Lovelace" }} />
          <NumberCell value={0.85} format={(value) => `${Math.round(value * 100)}%`} />
        </TableRow>
        <TableRow id="b" textValue="Grace Hopper" isCurrent>
          <PersonCell person={{ name: "Grace Hopper" }} />
          <NumberCell />
        </TableRow>
      </TableBody>
    </Table>,
  );

  it("is a named grid with a scrolling container around it", () => {
    expect(html).toContain('class="vps-table-container"');
    expect(html).toContain('role="grid"');
    expect(html).toContain('aria-label="Capacity"');
  });

  it("has column headers, with aria-sort on the sorted one and none on the other", () => {
    expect(html).toContain('role="columnheader"');
    expect(html).toMatch(/aria-sort="ascending"[^>]*>[\s\S]*?Person/);
    expect(html).toMatch(/aria-sort="none"[^>]*>[\s\S]*?Utilisation/);
  });

  it("has a select-all column and a named checkbox on each row", () => {
    expect(html).toContain('aria-label="Select all"');
    expect(html.match(/aria-label="Select"/g)).toHaveLength(2);
  });

  it("makes the first column the row header", () => {
    expect(html.match(/role="rowheader"/g)).toHaveLength(2);
  });

  it("marks the selected row aria-selected and leaves the other false", () => {
    expect(html).toMatch(
      /data-key="a"[^>]*aria-selected="true"|aria-selected="true"[^>]*data-key="a"/,
    );
    expect(html).toMatch(
      /data-key="b"[^>]*aria-selected="false"|aria-selected="false"[^>]*data-key="b"/,
    );
  });

  it("marks the current row, which is not the selected one", () => {
    expect(html).toMatch(/data-key="b"[^>]*data-current|data-current[^>]*data-key="b"/);
  });

  it("has a resizer only on the resizable column", () => {
    expect(html.match(/vps-table__resizer"/g)).toHaveLength(1);
  });

  it("has a sort glyph on each sortable column, hidden from assistive technology", () => {
    expect(html.match(/class="vps-table__sort"/g)).toHaveLength(2);
    expect(html).toMatch(/class="vps-table__sort"[^>]*aria-hidden="true"/);
  });

  it("right-aligns the number cell and the number column's header", () => {
    expect(html).toMatch(/data-align="end"[^>]*class="vps-table__column"/);
    expect(html).toMatch(/data-align="end" data-numeric="" class="vps-table__cell"/);
  });

  it("has no checkbox column without selection", () => {
    const plain = renderToStaticMarkup(
      <Table aria-label="Plain">
        {columns}
        <TableBody>
          <TableRow id="a" textValue="Ada Lovelace">
            <PersonCell person={{ name: "Ada Lovelace" }} />
            <NumberCell value={1} />
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(plain).not.toContain("Select all");
    expect(plain).not.toContain('type="checkbox"');
  });
});

describe("Table empty and loading states", () => {
  const empty = (props: { isPending?: boolean; message?: string }) =>
    renderToStaticMarkup(
      <Table
        aria-label="Capacity"
        isPending={props.isPending}
        renderEmptyState={props.message ? () => props.message : undefined}
      >
        {columns}
        <TableBody items={[]}>{() => <></>}</TableBody>
      </Table>,
    );

  it("says there is nothing to show unless told what to say", () => {
    expect(empty({})).toContain(defaultTableEmptyMessage);
    expect(empty({ message: "No people match" })).toContain("No people match");
    expect(empty({ message: "No people match" })).not.toContain(defaultTableEmptyMessage);
  });

  it("draws skeleton rows while loading without an empty live region, and no spinner", () => {
    const html = empty({ isPending: true });
    expect(html).toContain('class="vps-table__skeleton"');
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain(`aria-label="${tableLoadingText}"`);
    expect(html.match(/vps-skeleton-row/g)).toHaveLength(defaultLoadingRowCount);
    expect(html).not.toContain(defaultTableEmptyMessage);
    expect(html).not.toMatch(/spinner/i);
  });
});

describe("Table cell renderers", () => {
  const inRow = (cells: React.ReactNode) =>
    renderToStaticMarkup(
      provided(
        <Table aria-label="Cells">
          <TableHeader>
            <TableColumn id="one" isRowHeader>
              One
            </TableColumn>
          </TableHeader>
          <TableBody>
            <TableRow id="r" textValue="Row">
              {cells}
            </TableRow>
          </TableBody>
        </Table>,
      ),
    );

  it("shows an empty value as a dash for the eye and None for assistive technology", () => {
    const html = renderToStaticMarkup(<EmptyCellValue />);
    expect(html).toMatch(/aria-hidden="true">—</);
    expect(html).toContain(">None<");
  });

  it("makes every kind of cell empty from a missing value", () => {
    for (const cell of [
      <TextCell key="t" />,
      <TextCell key="t2">{""}</TextCell>,
      <NumberCell key="n" />,
      <PersonCell key="p" />,
      <LabelsCell key="l" />,
      <LabelsCell key="l2" labels={[]} />,
      <StatusCell key="s" />,
      <TaskStatusCell key="ts" />,
      <PriorityCell key="pr" />,
      <DateCell key="d" />,
    ]) {
      const html = inRow(cell);
      expect(html, String(cell.key)).toContain(">None<");
      expect(html, String(cell.key)).toContain("—");
    }
  });

  it("truncates text and keeps the whole text in the title", () => {
    const html = inRow(<TextCell>Principal consultant, Lisbon office</TextCell>);
    expect(html).toContain('title="Principal consultant, Lisbon office"');
    expect(cellsRule(".vps-table-text").get("text-overflow")).toBe("ellipsis");
    expect(cellsRule(".vps-table-text").get("white-space")).toBe("nowrap");
  });

  it("formats a number and puts its unit after it", () => {
    const html = inRow(<NumberCell value={34} unit="h" />);
    expect(html).toContain("34");
    expect(html).toContain("vps-table-number__unit");
    expect(inRow(<NumberCell value={1234.5} />)).toContain("1,234.5");
    expect(inRow(<NumberCell value={0.5} format={(v) => `${v * 100}%`} />)).toContain(
      "50%",
    );
  });

  it("names a person by text and hides the decorative avatar", () => {
    const html = inRow(<PersonCell person={{ name: "Ada Lovelace" }} />);
    expect(html).toContain('title="Ada Lovelace"');
    expect(html).not.toContain('role="img"');
  });

  it("shows task status and priority as a glyph with its name beside it", () => {
    expect(inRow(<TaskStatusCell status="in_progress" />)).toContain("In progress");
    expect(inRow(<PriorityCell priority="urgent" />)).toContain("Urgent");
  });

  it("shows a date as a chip with its tone in its name", () => {
    const html = inRow(<DateCell date={day("2026-12-11")} />);
    expect(html).toContain("11 Dec");
    expect(html).toContain("Due 11 Dec, soon");
  });

  it("shows status as a label with its words", () => {
    expect(inRow(<StatusCell tone="warning">Over capacity</StatusCell>)).toContain(
      "Over capacity",
    );
  });

  it("cuts chips at the cell's edge, never wrapping", () => {
    expect(cellsRule(".vps-table-chips").get("overflow")).toBe("hidden");
    expect(cellsRule(".vps-table-chips").get("display")).toBe("inline-flex");
  });
});
