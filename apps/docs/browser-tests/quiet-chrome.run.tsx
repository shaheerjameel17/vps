// Real-browser checks of the quiet chrome (Linear PLT-155, ENG-006 §22.1 to §22.3): a long
// page inside AppShell scrolls in the sheet and nowhere else, selecting something moves
// nothing, and the outline of the selected item returns for the users who need it.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import {
  AppShell,
  Inbox,
  ObjectPage,
  SegmentedControl,
  Sidebar,
  SidebarItem,
  SidebarSection,
  Tabs,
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
