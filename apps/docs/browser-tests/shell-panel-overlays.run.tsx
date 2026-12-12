// Real-browser regression tests for PLT-110 (audit findings A-11, A-20, A-32):
// 1. AppShell overlay drawer registers in ModalLayer, Escape closes only the topmost
//    overlay (nested Menu, Dialog, and Tooltip), and focus returns to the toggle button.
// 2. RTL overlay drawer driven by VultoProvider locale="ar" mirrors to inline-start and
//    uses a logical positive translateX transform when closed.
// 3. ViewToolbar and ObjectPage share disclosure panel semantics (aria-expanded +
//    aria-controls, no aria-pressed) and toggle via keyboard in a real browser.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import {
  AppShell,
  Button,
  Dialog,
  MenuItem,
  ObjectPage,
  PageHeader,
  PanelSection,
  PanelStack,
  Sidebar,
  SidebarSwitcher,
  ViewToolbar,
  VultoProvider,
} from "@vps/ui";
import { useState } from "react";
import { createPortal } from "react-dom";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-modal-open");
});

describe("PLT-110 AppShell drawer Escape and focus (A-11)", () => {
  it("closes only the topmost overlay on Escape and returns focus to the toggle", async () => {
    render(
      <VultoProvider platform="other">
        <div style={{ inlineSize: 400, blockSize: 500 }}>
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
                  <p>Dialog opened inside drawer.</p>
                </Dialog>
              </Sidebar>
            }
          >
            <p>Main content</p>
          </AppShell>
        </div>
      </VultoProvider>,
    );

    const toggle = screen.getByRole("button", { name: "Open navigation" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.focus();
    await userEvent.keyboard("{Enter}");

    const drawer = await screen.findByRole("dialog", { name: "Navigation" });
    expect(document.documentElement.getAttribute("data-modal-open")).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    // Nested menu: Escape closes only the menu.
    await userEvent.click(within(drawer).getByRole("button", { name: "Vulto" }));
    await waitFor(() => expect(screen.getByRole("menu")).toBeTruthy());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBe(drawer);

    // Nested Dialog: Escape closes only the Dialog.
    await userEvent.click(within(drawer).getByRole("button", { name: "Open dialog" }));
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: "Drawer dialog" })).toBeTruthy(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Drawer dialog" })).toBeNull(),
    );
    expect(screen.getByRole("dialog", { name: "Navigation" })).toBe(drawer);

    // Drawer itself closes on Escape and returns focus to toggle.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull(),
    );
    expect(document.documentElement.hasAttribute("data-modal-open")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it("traps Tab and Shift+Tab inside the open overlay drawer and ignores sibling portals (PLT-120, B-01)", async () => {
    render(
      <VultoProvider platform="other">
        <div style={{ inlineSize: 400, blockSize: 500 }}>
          <AppShell
            sidebarMode="overlay"
            header={<PageHeader breadcrumb={[{ label: "Overview" }]} />}
            sidebar={
              <Sidebar aria-label="Primary">
                <Button variant="secondary">First nav</Button>
                <Button variant="secondary">Last nav</Button>
              </Sidebar>
            }
          >
            <Button variant="secondary">Main action</Button>
          </AppShell>
          {createPortal(
            <button type="button">Outside portal action</button>,
            document.body,
          )}
        </div>
      </VultoProvider>,
    );

    const toggle = screen.getByRole("button", { name: "Open navigation" });
    const outsidePortal = screen.getByRole("button", { name: "Outside portal action" });
    toggle.focus();
    await userEvent.keyboard("{Enter}");

    const drawer = await screen.findByRole("dialog", { name: "Navigation" });
    const closeButton = within(drawer).getByRole("button", { name: "Close navigation" });
    const lastNav = within(drawer).getByRole("button", { name: "Last nav" });

    // Initial focus moves into the drawer on open.
    expect(drawer.contains(document.activeElement)).toBe(true);

    // Tab from the last item wraps to the first focusable element inside the drawer.
    lastNav.focus();
    expect(document.activeElement).toBe(lastNav);
    await userEvent.tab();
    expect(document.activeElement).toBe(closeButton);
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(outsidePortal);

    // Shift+Tab from the first focusable element wraps back to the last item inside the drawer.
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(lastNav);
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(outsidePortal);

    // Programmatic focus on a sibling portal outside AppShell is redirected back into the drawer.
    outsidePortal.focus();
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(outsidePortal);

    // Escape closes the drawer and returns focus to the toggle.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it("mirrors the overlay drawer transform in RTL via VultoProvider locale='ar' (A-32)", async () => {
    const { container } = render(
      <VultoProvider locale="ar" platform="other">
        <div style={{ inlineSize: 400, blockSize: 500 }}>
          <AppShell
            sidebarMode="overlay"
            header={<PageHeader breadcrumb={[{ label: "Overview" }]} />}
            sidebar={
              <Sidebar aria-label="Primary">
                <p>Nav item</p>
              </Sidebar>
            }
          >
            <p>Main content</p>
          </AppShell>
        </div>
      </VultoProvider>,
    );

    const shell = container.querySelector(".vps-app-shell");
    expect(shell?.getAttribute("dir")).toBe("rtl");
    if (!shell) throw new Error("Missing .vps-app-shell");

    const sidebar = container.querySelector(".vps-app-shell__sidebar");
    if (!sidebar) throw new Error("Missing .vps-app-shell__sidebar");
    // Closed RTL drawer translates off to the inline-start (positive X) edge.
    const shift = getComputedStyle(shell).getPropertyValue("--vps-drawer-shift").trim();
    expect(shift).toBe("100%");

    const toggle = screen.getByRole("button", { name: "Open navigation" });
    await userEvent.click(toggle);
    await screen.findByRole("dialog", { name: "Navigation" });
    await waitFor(() => expect(getComputedStyle(sidebar).transform).toBe("none"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Navigation" })).toBeNull(),
    );
  });
});

describe("PLT-110 unified panel toggle semantics (A-20)", () => {
  it("uses aria-expanded + aria-controls in ViewToolbar and ObjectPage via keyboard", async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <VultoProvider platform="other">
          <div style={{ inlineSize: 960, blockSize: 500 }}>
            <PageHeader
              breadcrumb={[{ label: "Task" }]}
              tabBarActions={
                <ViewToolbar
                  collapseMode="never"
                  isPanelSelected={open}
                  onPanelChange={setOpen}
                  panelLabel="Properties panel"
                  panelControlsId="browser-props-panel"
                />
              }
            />
            <ObjectPage
              title="Sample object"
              panelId="browser-props-panel"
              panelLabel="Task properties"
              isPanelOpen={open}
              panel={
                <PanelStack>
                  <PanelSection title="Details">Content</PanelSection>
                </PanelStack>
              }
            />
          </div>
        </VultoProvider>
      );
    }

    render(<Harness />);
    const toggle = screen.getByRole("button", { name: "Properties panel" });
    const panel = screen.getByRole("complementary", { name: "Task properties" });

    expect(toggle.hasAttribute("aria-pressed")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.classList.contains("vps-side-panel")).toBe(true);

    toggle.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("false"));
    expect(panel.hasAttribute("inert")).toBe(true);

    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(toggle.getAttribute("aria-expanded")).toBe("true"));
    expect(panel.hasAttribute("inert")).toBe(false);
  });
});
