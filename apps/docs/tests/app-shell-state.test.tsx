// @vitest-environment jsdom
// AppShell single-sidebar-instance test across the 800 px collapse boundary (PLT-94),
// plus PLT-110 tests for ModalLayer integration, nested Escape, focus return, and
// useIsScrollable ResizeObserver guard (ENG-006 §20.3; audit A-11, A-32).
import {
  AppShell,
  Button,
  Dialog,
  MenuItem,
  PageHeader,
  Sidebar,
  SidebarSwitcher,
} from "@vps/ui";
import { hasOpenModal } from "../../../packages/ui/src/components/modalLayer";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsScrollable } from "../../../packages/ui/src/components/useIsScrollable";
import { provided } from "./provided";

describe("PLT-94 AppShell sidebar persistence", () => {
  it("keeps one sidebar instance mounted when crossing the 800 px collapse width", () => {
    let mounts = 0;
    function StatefulSidebar() {
      const [count, setCount] = useState(0);
      useState(() => {
        mounts += 1;
        return null;
      });
      return (
        <div>
          <span data-testid="sidebar-count">{count}</span>
          <button type="button" onClick={() => setCount((c) => c + 1)}>
            Increment sidebar
          </button>
        </div>
      );
    }

    const { rerender } = render(
      provided(
        <AppShell sidebar={<StatefulSidebar />} sidebarMode="docked">
          <p>Body</p>
        </AppShell>,
      ),
    );
    expect(mounts).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Increment sidebar" }));
    expect(screen.getByTestId("sidebar-count").textContent).toBe("1");

    // Cross into overlay mode (closed), then open drawer, then back to docked.
    rerender(
      provided(
        <AppShell
          sidebar={<StatefulSidebar />}
          sidebarMode="overlay"
          isSidebarOpen={false}
        >
          <p>Body</p>
        </AppShell>,
      ),
    );
    expect(mounts).toBe(1);

    rerender(
      provided(
        <AppShell
          sidebar={<StatefulSidebar />}
          sidebarMode="overlay"
          isSidebarOpen={true}
        >
          <p>Body</p>
        </AppShell>,
      ),
    );
    expect(mounts).toBe(1);
    expect(screen.getByTestId("sidebar-count").textContent).toBe("1");

    rerender(
      provided(
        <AppShell sidebar={<StatefulSidebar />} sidebarMode="docked">
          <p>Body</p>
        </AppShell>,
      ),
    );
    expect(mounts).toBe(1);
    expect(screen.getByTestId("sidebar-count").textContent).toBe("1");
  });
});

describe("PLT-110 AppShell drawer modal layer and Escape (A-11)", () => {
  afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute("data-modal-open");
  });

  it("registers the open overlay drawer in ModalLayer and returns focus to the toggle", async () => {
    render(
      provided(
        <AppShell
          sidebarMode="overlay"
          header={<PageHeader breadcrumb={[{ label: "Overview" }]} />}
          sidebar={
            <Sidebar
              aria-label="Primary"
              header={
                <SidebarSwitcher label="Vulto" mark="V">
                  <MenuItem id="settings">Settings</MenuItem>
                </SidebarSwitcher>
              }
            >
              <Dialog
                title="Drawer dialog"
                trigger={<Button variant="secondary">Open dialog</Button>}
              >
                <p>Nested modal body</p>
              </Dialog>
            </Sidebar>
          }
        >
          <p>Body</p>
        </AppShell>,
      ),
    );

    expect(hasOpenModal()).toBe(false);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    toggle.focus();
    fireEvent.click(toggle);

    const drawer = await screen.findByRole("dialog", { name: "Navigation" });
    expect(hasOpenModal()).toBe(true);
    expect(document.documentElement.getAttribute("data-modal-open")).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    // Nested menu: Escape closes only the menu, leaving the drawer open.
    fireEvent.click(screen.getByRole("button", { name: "Vulto" }));
    const menu = await screen.findByRole("menu");
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBe(drawer);
    expect(hasOpenModal()).toBe(true);

    // Nested Dialog: Escape closes only the Dialog, leaving the drawer open.
    fireEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    const innerDialog = await screen.findByRole("dialog", { name: "Drawer dialog" });
    fireEvent.keyDown(innerDialog, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Drawer dialog" })).toBeNull(),
    );
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBe(drawer);
    expect(hasOpenModal()).toBe(true);

    // Final Escape closes the drawer, clears modal state, and returns focus to toggle.
    fireEvent.keyDown(drawer, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull(),
    );
    expect(hasOpenModal()).toBe(false);
    expect(document.documentElement.hasAttribute("data-modal-open")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("sets dir='rtl' on AppShell when VultoProvider locale is Arabic", () => {
    const { container } = render(
      provided(
        <AppShell
          sidebarMode="overlay"
          sidebar={
            <Sidebar aria-label="Primary">
              <p>Nav</p>
            </Sidebar>
          }
        >
          <p>Body</p>
        </AppShell>,
        { locale: "ar" },
      ),
    );
    expect(container.querySelector(".vps-app-shell")?.getAttribute("dir")).toBe("rtl");
  });

  it("traps focus inside the open overlay drawer and keeps sibling portals unreachable (PLT-120, B-01)", async () => {
    render(
      provided(
        <>
          <AppShell
            sidebarMode="overlay"
            header={<PageHeader breadcrumb={[{ label: "Overview" }]} />}
            sidebar={
              <Sidebar aria-label="Primary">
                <button type="button">First nav item</button>
                <button type="button">Last nav item</button>
              </Sidebar>
            }
          >
            <button type="button">Main button</button>
          </AppShell>
          {createPortal(
            <button type="button">Outside portal button</button>,
            document.body,
          )}
        </>,
      ),
    );

    const toggle = screen.getByRole("button", { name: "Open navigation" });
    const mainButton = screen.getByRole("button", { name: "Main button" });
    const portalButton = screen.getByRole("button", { name: "Outside portal button" });

    toggle.focus();
    fireEvent.click(toggle);

    const drawer = await screen.findByRole("dialog", { name: "Navigation" });
    const closeButton = screen.getByRole("button", { name: "Close navigation" });
    const lastNav = screen.getByRole("button", { name: "Last nav item" });

    // Background content inside AppShell is inert.
    expect(mainButton.closest("[inert]")).not.toBeNull();

    // Direct focus attempt on a sibling portal outside AppShell is pulled back into the drawer.
    closeButton.focus();
    portalButton.focus();
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(portalButton);

    // Tab keydown from the last item wraps inside the drawer (does not escape to the portal).
    lastNav.focus();
    fireEvent.keyDown(lastNav, { key: "Tab" });
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(portalButton);

    // Shift+Tab from the first item wraps inside the drawer (does not escape to the portal).
    closeButton.focus();
    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(portalButton);

    // Closing returns focus to the toggle (single focus-return mechanism via useFocusReturn).
    fireEvent.keyDown(drawer, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull(),
    );
    expect(document.activeElement).toBe(toggle);
  });
});

describe("PLT-110 useIsScrollable ResizeObserver guard (A-32)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not throw when ResizeObserver is unavailable", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      const scrolls = useIsScrollable(ref);
      return (
        <div ref={ref} data-scrolls={String(scrolls)}>
          Content
        </div>
      );
    }
    expect(() => render(<Probe />)).not.toThrow();
  });
});
