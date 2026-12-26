// ViewToolbar, DisplayOptions, and GroupedList patterns (Linear PLT-51, PLT-35; ENG-006
// §14.5, §15.3, §16.1, §16.8, §19.2, §19.4, §19.5, §19.7; ADR-013).
import {
  Button,
  DisplayOptions,
  GroupBand,
  GroupedList,
  ListRow,
  MenuItem,
  ViewToolbar,
} from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import {
  contrastRatio,
  defaultDisplayLayouts,
  DisplayOptionsPanel,
  markContrastMinimum,
  textContrastMinimum,
  viewToolbarCollapseWidth,
} from "@vps/ui/internal";
import { readComponentCss as sheet, ruleDeclarations } from "./css";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { provided } from "./provided";

const toolbarCss = sheet("ViewToolbar.css");
const displayCss = sheet("DisplayOptions.css");
const groupedListCss = sheet("GroupedList.css");

describe("PLT-51 ViewToolbar markup", () => {
  const html = renderToStaticMarkup(
    provided(
      <ViewToolbar
        collapseMode="never"
        filterMenu={<MenuItem id="status">Status</MenuItem>}
        isFilterActive
        displayOptions={{
          groupingOptions: [{ id: "status", label: "Status" }],
          defaultSelectedGroupingKey: "status",
        }}
        isInsightsSelected={false}
        insightsControlsId="insights-panel"
        isPanelSelected={true}
        panelControlsId="details-panel"
      />,
    ),
  );

  it("renders a labelled toolbar with circle icon buttons (PLT-35)", () => {
    expect(html).toContain('role="toolbar"');
    expect(html).toContain('aria-label="View options"');
    expect(html).toContain('aria-label="Filter"');
    expect(html).toContain('aria-label="Display options"');
    expect(html).toContain('aria-label="Insights"');
    expect(html).toContain('aria-label="Side panel"');
    expect(html).toContain('data-shape="circle"');
    expect(html).toContain('data-active=""');
  });

  it("sets aria-pressed on Insights and disclosure aria-expanded + aria-controls on PanelToggle (B-07)", () => {
    expect(html).toMatch(
      /aria-label="Insights"[^>]*aria-controls="insights-panel"[^>]*aria-pressed="false"/,
    );
    expect(html).not.toMatch(/aria-label="Insights"[^>]*aria-expanded/);
    expect(html).toMatch(
      /aria-label="Side panel"[^>]*aria-expanded="true"[^>]*aria-controls="details-panel"/,
    );
    expect(html).not.toMatch(/aria-label="Side panel"[^>]*aria-pressed/);
  });

  it("collapses Insights and Side panel into an overflow menu when narrow", () => {
    expect(viewToolbarCollapseWidth).toBe(400);
    const collapsed = renderToStaticMarkup(
      provided(
        <ViewToolbar
          collapseMode="always"
          filterMenu={<MenuItem id="status">Status</MenuItem>}
          displayOptions={{
            groupingOptions: [{ id: "status", label: "Status" }],
          }}
          defaultInsightsSelected={false}
          defaultPanelSelected={true}
        />,
      ),
    );
    expect(collapsed).toContain('data-collapsed=""');
    expect(collapsed).toContain('aria-label="Filter"');
    expect(collapsed).toContain('aria-label="Display options"');
    expect(collapsed).toContain('aria-label="More view options"');
    expect(collapsed).not.toContain('aria-label="Insights"');
    expect(collapsed).not.toContain('aria-label="Side panel"');
  });
});

describe("PLT-51 DisplayOptions markup", () => {
  it("renders a circle trigger button with accessible name", () => {
    const html = renderToStaticMarkup(
      provided(
        <DisplayOptions
          groupingOptions={[{ id: "status", label: "Status" }]}
          defaultSelectedGroupingKey="status"
        />,
      ),
    );
    expect(html).toContain('aria-label="Display options"');
    expect(html).toContain('data-shape="circle"');
  });

  it("renders layout radio group, labelled selects, switches, and property pills", () => {
    const html = renderToStaticMarkup(
      provided(
        <DisplayOptionsPanel
          defaultSelectedLayoutKey="list"
          groupingOptions={[{ id: "status", label: "Status" }]}
          defaultSelectedGroupingKey="status"
          subGroupingOptions={[{ id: "none", label: "No sub-grouping" }]}
          defaultSelectedSubGroupingKey="none"
          orderingOptions={[{ id: "priority", label: "Priority" }]}
          defaultSelectedOrderingKey="priority"
          toggles={[
            { id: "empty", label: "Show empty groups", defaultSelected: false },
            { id: "sub", label: "Show sub-tasks", defaultSelected: true },
          ]}
          properties={[
            { id: "priority", label: "Priority" },
            { id: "due", label: "Due date" },
          ]}
          defaultSelectedPropertyKeys={new Set(["priority"])}
          onReset={() => {}}
        />,
      ),
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Layout"');
    expect(html).toContain("List");
    expect(html).toContain("Board");
    expect(html).not.toContain("Timeline");
    expect(html).toContain("Grouping");
    expect(html).toContain("Sub-grouping");
    expect(html).toContain("Ordering");
    expect(html).toContain('role="switch"');
    expect(html).toContain("Show empty groups");
    expect(html).toContain("Show sub-tasks");
    expect(html).toContain("Display properties");
    expect(html).toContain("Reset to defaults");
  });

  it("defaults layouts to List and Board (without Timeline) and allows overriding via layouts prop", () => {
    expect(defaultDisplayLayouts.map((layout) => layout.id)).toEqual(["list", "board"]);

    const customHtml = renderToStaticMarkup(
      provided(
        <DisplayOptionsPanel
          layouts={[
            { id: "list", label: "List" },
            { id: "table", label: "Table" },
          ]}
          defaultSelectedLayoutKey="list"
        />,
      ),
    );
    expect(customHtml).toContain("List");
    expect(customHtml).toContain("Table");
    expect(customHtml).not.toContain("Board");
  });
});

describe("PLT-51 GroupedList markup", () => {
  it("hides the bulk bar when no rows are selected and keeps current row neutral", () => {
    const html = renderToStaticMarkup(
      provided(
        <GroupedList aria-label="Tasks" defaultSelectedKeys={new Set()}>
          <GroupBand label="In progress" count={1}>
            <ListRow id="a" title="First task" isCurrent />
          </GroupBand>
        </GroupedList>,
      ),
    );
    expect(html).toContain('role="grid"');
    expect(html).toContain('data-current=""');
    expect(html).not.toContain('aria-label="Bulk actions"');
  });

  it("shows the inset bulk bar with count, actions, and Clear when rows are checked", () => {
    const html = renderToStaticMarkup(
      provided(
        <GroupedList
          aria-label="Tasks"
          defaultSelectedKeys={new Set(["a", "b"])}
          bulkActions={<Button size="sm">Archive</Button>}
        >
          <GroupBand label="In progress" count={2}>
            <ListRow id="a" title="First task" />
            <ListRow id="b" title="Second task" />
          </GroupBand>
        </GroupedList>,
      ),
    );
    expect(html).toContain('role="toolbar"');
    expect(html).toContain('aria-label="Bulk actions"');
    expect(html).toContain("2 selected");
    expect(html).toContain("Clear");
    expect(html).toContain("Archive");
  });
});

describe("PLT-51 styles, RTL logical properties, and contrast", () => {
  it("uses logical CSS properties only across all three stylesheets", () => {
    for (const [name, css] of [
      ["ViewToolbar.css", toolbarCss],
      ["DisplayOptions.css", displayCss],
      ["GroupedList.css", groupedListCss],
    ] as const) {
      expect(css, name).not.toMatch(
        /\b(margin|padding|border)-(left|right|top|bottom)\s*:/,
      );
      expect(css, name).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
    }
  });

  it.each([
    [".vps-view-toolbar__item[data-active] .vps-button"],
    ['.vps-view-toolbar .vps-button[aria-expanded="true"]'],
    [".vps-view-toolbar .vps-view-toolbar__toggle[data-selected]"],
  ])("shows %s with a neutral fill and no visible outline (§22.1)", (selector) => {
    const on = ruleDeclarations(toolbarCss, selector, { stripMedia: true });
    expect(Object.fromEntries(on)).toEqual({
      "--vps-toggle-border": "transparent",
      "--vps-button-bg": "var(--color-bg-pressed)",
      "--vps-button-border": "var(--vps-toggle-border)",
      "--vps-button-text": "var(--color-text-primary)",
    });
  });

  it("meets AA contrast in both Light and Dark themes for active states and bulk bar", () => {
    for (const theme of ["light", "dark"] as const) {
      const tokens = resolvedThemes[theme];
      // The stroke that returns for more contrast (§22.1), and text on the pressed fill.
      expect(
        contrastRatio(tokens["color.border.field"], tokens["color.bg.surface"]),
        `${theme}: border.field on bg.surface`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      expect(
        contrastRatio(tokens["color.text.primary"], tokens["color.bg.pressed"]),
        `${theme}: text.primary on bg.pressed`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
      // Display menu text, and the field stroke on bg.subtle.
      expect(
        contrastRatio(tokens["color.text.primary"], tokens["color.bg.surface"]),
        `${theme}: text.primary on bg.surface`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
      expect(
        contrastRatio(tokens["color.border.field"], tokens["color.bg.subtle"]),
        `${theme}: border.field on bg.subtle`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      // Bulk bar text on bg.overlay.
      expect(
        contrastRatio(tokens["color.text.primary"], tokens["color.bg.overlay"]),
        `${theme}: text.primary on bg.overlay`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
    }
  });

  it("computes the 'all' selected count from children on initial render without DOM lag", () => {
    const html = renderToStaticMarkup(
      provided(
        <GroupedList aria-label="Tasks" selectedKeys="all" disabledKeys={["b"]}>
          <GroupBand label="Open" count={3} />
          <ListRow id="a" title="First" />
          <ListRow id="b" title="Disabled via key" />
          <ListRow id="c" title="Disabled via prop" isDisabled />
          <ListRow id="d" title="Fourth" />
        </GroupedList>,
      ),
    );
    expect(html).toContain("2 selected");
  });
});
