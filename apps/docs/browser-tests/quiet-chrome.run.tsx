// Real-browser checks of the quiet chrome (Linear PLT-155, ENG-006 §22.1 to §22.3): a long
// page inside AppShell scrolls in the sheet and nowhere else, selecting something moves
// nothing, and the outline of the selected item returns for the users who need it.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import {
  AppShell,
  Inbox,
  InboxItem,
  InboxList,
  List,
  ListRow,
  MenuItem,
  ObjectPage,
  PanelToggle,
  SegmentedControl,
  Sidebar,
  SidebarItem,
  SidebarSection,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  Tabs,
  ViewToolbar,
  VultoProvider,
} from "@vps/ui";
import type { ReactNode } from "react";
import { commands, userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

declare module "vitest/browser" {
  interface BrowserCommands {
    emulateContrast: (settings: {
      forcedColors?: "active" | "none" | null;
      contrast?: "more" | "no-preference" | null;
    }) => Promise<void>;
  }
}

const must = <T extends Element>(selector: string, root: ParentNode = document): T => {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

/** What "How to consume" asks of the host app: every ancestor of the shell has a height. */
function giveThePageAHeight(): () => void {
  const style = document.createElement("style");
  style.textContent =
    "html, body, .root { height: 100% !important; margin: 0 !important; padding: 0 !important; }";
  document.head.append(style);
  return () => style.remove();
}

/** Content hidden from the eye the usual way: absolutely positioned and one pixel big. */
const hidden = {
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
} as const;

const rows = Array.from({ length: 120 }, (_, index) => (
  <p key={index}>
    Row {index + 1}
    <span style={hidden}>hidden {index + 1}</span>
  </p>
));

function Page({ children }: { children: ReactNode }) {
  return (
    <VultoProvider platform="other">
      <AppShell
        sidebarMode="docked"
        sidebar={
          <Sidebar aria-label="Primary" footer={<a href="#/help">Help</a>}>
            <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} isCurrent />
            <SidebarItem href="#/tasks" label="Tasks" icon={Inbox} />
            <SidebarSection title="Delivery">
              <SidebarItem href="#/projects" label="Projects" icon={Inbox} />
            </SidebarSection>
          </Sidebar>
        }
      >
        {children}
      </AppShell>
    </VultoProvider>
  );
}

function mount(children: ReactNode) {
  const root = document.createElement("div");
  root.className = "root";
  document.body.append(root);
  return render(<Page>{children}</Page>, { container: root });
}

let removeStyle = () => {};
beforeEach(() => {
  removeStyle = giveThePageAHeight();
});
afterEach(async () => {
  cleanup();
  removeStyle();
  document.body.replaceChildren();
  await commands.emulateContrast({ forcedColors: null, contrast: null });
});

describe("PLT-155 a long page inside AppShell (ENG-006 §22.3)", () => {
  it("keeps the document as tall as the window and scrolls only the sheet's body", () => {
    mount(rows);
    const main = must<HTMLElement>(".vps-app-shell__main");
    const panel = must(".vps-app-shell__panel").getBoundingClientRect();
    const footer = must(".vps-sidebar__footer");

    expect(document.documentElement.scrollHeight).toBe(window.innerHeight);
    expect(main.scrollHeight).toBeGreaterThan(main.clientHeight);
    // All four corners of the sheet are in the window.
    expect(panel.top).toBeGreaterThan(0);
    expect(panel.bottom).toBeLessThan(window.innerHeight);

    const before = footer.getBoundingClientRect();
    expect(before.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(window.innerHeight - before.bottom).toBeLessThanOrEqual(8);

    main.scrollTop = main.scrollHeight;
    expect(main.scrollTop).toBeGreaterThan(0);
    expect(document.documentElement.scrollTop).toBe(0);
    expect(footer.getBoundingClientRect().bottom).toBe(before.bottom);
    expect(must(".vps-app-shell__panel").getBoundingClientRect().top).toBe(panel.top);
  });

  it("keeps hidden content inside the columns of an object page", () => {
    mount(
      <ObjectPage title="Long task" panel={rows} panelLabel="Properties">
        {rows}
      </ObjectPage>,
    );
    const main = must<HTMLElement>(".vps-app-shell__main");
    const column = must<HTMLElement>(".vps-object-page__main");
    const panel = must<HTMLElement>(".vps-object-page__panel-inner");
    expect(document.documentElement.scrollHeight).toBe(window.innerHeight);
    expect(main.scrollHeight).toBe(main.clientHeight);
    expect(column.scrollHeight).toBeGreaterThan(column.clientHeight);
    expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
  });

  it("starts a section 12 px further from the group above it than items are apart", () => {
    mount(<p>Short</p>);
    const [first, second] = [...document.querySelectorAll(".vps-sidebar__item")].map(
      (item) => item.getBoundingClientRect(),
    );
    const section = must(".vps-sidebar__section").getBoundingClientRect();
    if (!first || !second) throw new Error("Missing sidebar items");
    const itemGap = second.top - first.bottom;
    expect(section.top - second.bottom).toBe(itemGap + 12);
    expect(getComputedStyle(must(".vps-sidebar__footer")).borderTopWidth).toBe("0px");
  });
});

describe("PLT-155 selection in navigation (ENG-006 §22.1)", () => {
  const picker = (
    <>
      <Tabs
        aria-label="Views"
        tabs={[
          { id: "a", label: "Overview" },
          { id: "b", label: "Activity" },
        ]}
        defaultSelectedKey="a"
      />
      <div style={{ display: "inline-block" }}>
        <SegmentedControl
          aria-label="Layout"
          items={[
            { id: "a", label: "List" },
            { id: "b", label: "Board" },
          ]}
          defaultSelectedKey="a"
        />
      </div>
    </>
  );
  const boxes = (selector: string) =>
    [...document.querySelectorAll(selector)].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height];
    });

  it("moves nothing when the selected tab and segment change", async () => {
    mount(picker);
    const tabs = boxes(".vps-tab");
    const segments = boxes(".vps-segmented-control__segment");
    await userEvent.click(screen.getByRole("tab", { name: "Activity" }));
    await userEvent.click(screen.getByText("Board"));
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Board" })).toHaveProperty(
        "checked",
        true,
      ),
    );
    expect(screen.getByRole("tab", { name: "Activity" }).ariaSelected).toBe("true");
    expect(boxes(".vps-tab")).toEqual(tabs);
    expect(boxes(".vps-segmented-control__segment")).toEqual(segments);
  });

  const selected = [
    ".vps-sidebar__item[data-current]",
    ".vps-tab[data-selected]",
    ".vps-segmented-control__segment[data-selected]",
  ];
  const borders = (selectors: readonly string[]) =>
    selectors.map((selector) => getComputedStyle(must(selector)).borderTopColor);
  const clear = "rgba(0, 0, 0, 0)";

  it("shows no outline at rest, and one with more contrast or forced colours", async () => {
    mount(picker);
    expect(borders(selected)).toEqual([clear, clear, clear]);

    await commands.emulateContrast({ contrast: "more" });
    await waitFor(() => expect(borders(selected)).not.toContain(clear));

    await commands.emulateContrast({ contrast: null, forcedColors: "active" });
    await waitFor(() => {
      const on = borders(selected);
      const off = borders([
        ".vps-sidebar__item:not([data-current])",
        ".vps-tab:not([data-selected])",
        ".vps-segmented-control__segment:not([data-selected])",
      ]);
      const page = getComputedStyle(document.body).backgroundColor;
      for (const colour of on) expect(colour).not.toBe(page);
      expect(new Set(on).size).toBe(1);
      for (const colour of off) expect(colour).not.toBe(on[0]);
    });
  });
});

describe("PLT-155 toggles and the current row (ENG-006 §22.1)", () => {
  const people = [
    { id: "a", name: "Ananya" },
    { id: "b", name: "Tariq" },
    { id: "c", name: "Mira" },
  ];
  /** Everything of §22.1 r24, on or off: nothing else differs between the two. */
  const view = (on: boolean, checked: string[] = []) => (
    <>
      <ViewToolbar
        collapseMode="never"
        filterMenu={<MenuItem id="status">Status</MenuItem>}
        isFilterActive={on}
        displayOptions={{}}
        isInsightsSelected={on}
        isPanelSelected={on}
      />
      <PanelToggle label="Details" isOpen={on} />
      <List aria-label="Tasks" selectionMode="multiple" selectedKeys={new Set(checked)}>
        {people.map(({ id, name }) => (
          <ListRow key={id} id={id} title={name} isCurrent={on && id === "b"} />
        ))}
      </List>
      <InboxList aria-label="Inbox">
        {people.map(({ id, name }) => (
          <InboxItem
            key={id}
            id={id}
            title={name}
            actor={{ name: "Ada Lovelace" }}
            action="assigned you"
            time="2026-12-26T09:00:00Z"
            isCurrent={on && id === "b"}
          />
        ))}
      </InboxList>
      <Table aria-label="People" selectionMode="multiple" selectedKeys={new Set(checked)}>
        <TableHeader>
          <TableColumn id="name" isRowHeader>
            Name
          </TableColumn>
          <TableColumn id="key">Key</TableColumn>
        </TableHeader>
        <TableBody>
          {people.map(({ id, name }) => (
            <TableRow key={id} id={id} textValue={name} isCurrent={on && id === "b"}>
              <TableCell>{name}</TableCell>
              <TableCell>{id}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
  const page = (on: boolean, checked?: string[]) => <Page>{view(on, checked)}</Page>;
  const root = () => {
    const element = document.createElement("div");
    element.className = "root";
    document.body.append(element);
    return element;
  };

  const boxes = () =>
    [
      ...document.querySelectorAll(
        ".vps-view-toolbar .vps-button, [data-panel-toggle], .vps-list-row, .vps-list-row *, .vps-table__cell, .vps-table__cell *",
      ),
    ].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height];
    });

  const button = (name: string) => screen.getByRole("button", { name });
  const list = (name: string, state: string) =>
    must(`[aria-label="${name}"] .vps-list-row${state}`);
  const cell = (state: string) => must(`.vps-table__row${state} .vps-table__cell`);
  const clear = "rgba(0, 0, 0, 0)";
  const border = (element: Element) => getComputedStyle(element).borderTopColor;
  /** A Table row's stroke is a shadow on its cells. */
  const shadow = (element: Element) => {
    const colours = getComputedStyle(element).boxShadow.match(/rgba?\([^)]+\)/g) ?? [];
    expect(new Set(colours).size).toBe(1);
    return colours[0];
  };

  const outlines = () => ({
    filter: border(button("Filter")),
    insights: border(button("Insights")),
    panel: border(button("Side panel")),
    panelOutside: border(button("Details")),
    listRow: border(list("Tasks", "[data-current]")),
    inboxItem: border(list("Inbox", "[data-current]")),
    tableRow: shadow(cell("[data-current]")),
  });

  it("moves nothing when a toggle turns on and a row becomes current", () => {
    const { rerender } = render(page(false), { container: root() });
    const before = boxes();
    expect(before.length).toBeGreaterThan(30);
    rerender(page(true));
    expect(document.querySelectorAll("[data-current]")).not.toHaveLength(0);
    expect(boxes()).toEqual(before);
  });

  it("shows the pressed fill and no outline at rest", () => {
    render(page(true), { container: root() });
    for (const [name, colour] of Object.entries(outlines())) {
      expect(colour, name).toBe(clear);
    }
    const probe = document.createElement("i");
    probe.style.background = "var(--color-bg-pressed)";
    document.body.append(probe);
    const pressed = getComputedStyle(probe).backgroundColor;
    for (const element of [
      button("Filter"),
      button("Insights"),
      button("Side panel"),
      button("Details"),
      list("Tasks", "[data-current]"),
      list("Inbox", "[data-current]"),
      cell("[data-current]"),
    ]) {
      expect(getComputedStyle(element).backgroundColor).toBe(pressed);
    }
  });

  it("shows an open menu's or popover's button the same way", async () => {
    render(page(false), { container: root() });
    for (const name of ["Filter", "Display options"]) {
      const trigger = button(name);
      const rest = border(trigger);
      expect(rest).not.toBe(clear);
      await userEvent.click(trigger);
      await waitFor(() => expect(trigger.ariaExpanded).toBe("true"));
      await waitFor(() => expect(border(trigger)).toBe(clear));
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(trigger.ariaExpanded).toBe("false"));
      await waitFor(() => expect(border(trigger)).toBe(rest));
    }
  });

  it("brings the outline back with more contrast", async () => {
    render(page(true), { container: root() });
    await commands.emulateContrast({ contrast: "more" });
    const probe = document.createElement("i");
    probe.style.color = "var(--color-border-field)";
    document.body.append(probe);
    const field = getComputedStyle(probe).color;
    await waitFor(() => {
      for (const [name, colour] of Object.entries(outlines())) {
        expect(colour, name).toBe(field);
      }
    });
  });

  it("has an outline in a system colour in forced colours, only when on or current", async () => {
    render(page(true), { container: root() });
    await commands.emulateContrast({ forcedColors: "active" });
    const probe = document.createElement("i");
    probe.style.color = "Highlight";
    document.body.append(probe);
    const layer = (element: Element) => getComputedStyle(element, "::after");
    await waitFor(() => {
      const highlight = getComputedStyle(probe).color;
      const on = [
        button("Filter"),
        button("Insights"),
        button("Side panel"),
        button("Details"),
        list("Tasks", "[data-current]"),
        list("Inbox", "[data-current]"),
      ];
      for (const element of on) expect(border(element)).toBe(highlight);
      const off = [button("Display options"), list("Tasks", ":not([data-current])")];
      for (const element of off) expect(border(element)).not.toBe(highlight);

      // Shadows are not drawn in forced colours, so a layer on the cells draws the stroke.
      const cells = [
        ...document.querySelectorAll(".vps-table__row[data-current] .vps-table__cell"),
      ];
      expect(cells.length).toBeGreaterThan(1);
      for (const element of cells) {
        expect(layer(element).borderTopColor).toBe(highlight);
        expect(layer(element).borderTopWidth).toBe("1px");
        expect(layer(element).borderBottomWidth).toBe("1px");
      }
      const [first, last] = [cells[0], cells.at(-1)];
      if (!first || !last) throw new Error("Missing cells");
      expect(layer(first).borderLeftWidth).toBe("1px");
      expect(layer(first).borderRightWidth).toBe("0px");
      expect(layer(last).borderRightWidth).toBe("1px");
      expect(layer(cell(":not([data-current])")).content).toBe("none");
    });
  });

  it("keeps the stroke of a row that is both checked and current", () => {
    render(page(true, ["b"]), { container: root() });
    const probe = document.createElement("i");
    probe.style.color = "var(--color-border-field)";
    document.body.append(probe);
    const field = getComputedStyle(probe).color;
    expect(border(list("Tasks", "[data-selected][data-current]"))).toBe(field);
    expect(shadow(cell("[data-selected][data-current]"))).toBe(field);
  });

  it("does not cover the focus ring of a current table row", async () => {
    render(page(true), { container: root() });
    const target = must<HTMLElement>(".vps-table__row[data-current] .vps-table__cell");
    const ring = async () => {
      target.focus();
      await userEvent.keyboard("{ArrowRight}");
      const focused = must(".vps-table__cell[data-focus-visible]");
      return [focused, getComputedStyle(focused).outlineWidth] as const;
    };
    await commands.emulateContrast({ forcedColors: "active" });
    const [focused, width] = await ring();
    expect(width).toBe("2px");
    expect(getComputedStyle(focused, "::after").content).toBe("none");
  });
});
