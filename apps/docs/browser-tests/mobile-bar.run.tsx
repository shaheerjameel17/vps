// PLT-101: the mobile bar at 390 px, in a real browser with the size of a phone.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { List, ListRow, createToastQueue, ToastRegion } from "@vps/ui";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { AppShell } from "@vps/ui";
import { DocsProvider } from "../src/DocsProvider";
import { DocsMobileBar } from "../src/MobileBar";
import { LiveVpsSidebar } from "../src/Sidebar";

afterEach(async () => {
  cleanup();
  await page.viewport(1280, 720);
});

const rows = Array.from({ length: 40 }, (_, index) => `Task ${index + 1}`);
const queue = createToastQueue();

const App = ({ hasBar = true }: { hasBar?: boolean }) => (
  <div style={{ position: "fixed", inset: 0 }}>
    <AppShell
      sidebar={<LiveVpsSidebar />}
      mainLabel="My Work"
      {...(hasBar && { mobileBar: <DocsMobileBar /> })}
    >
      <List aria-label="Tasks">
        {rows.map((title) => (
          <ListRow key={title} id={title} title={title} />
        ))}
      </List>
    </AppShell>
    <ToastRegion queue={queue} />
  </div>
);

const bar = () => screen.queryByRole("navigation", { name: "Main" });
const box = (element: Element) => element.getBoundingClientRect();

describe("MobileBar on a phone (PLT-101)", () => {
  it("has 44 px targets inside the screen at 390 px", async () => {
    await page.viewport(390, 844);
    render(<App />, { wrapper: DocsProvider });
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const targets = [
      ...within(nav).getAllByRole("link"),
      ...within(nav).getAllByRole("button"),
    ];
    expect(targets).toHaveLength(4);
    for (const target of targets) {
      expect(box(target).width).toBeGreaterThanOrEqual(44);
      expect(box(target).height).toBeGreaterThanOrEqual(44);
    }
    expect(box(nav).bottom).toBe(844);
    expect(box(nav).width).toBe(390);
    expect(document.documentElement.scrollWidth).toBe(390);
  });

  it("hides nothing behind it: the last row and a toast are above it", async () => {
    await page.viewport(390, 844);
    render(<App />, { wrapper: DocsProvider });
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const last = screen.getByRole("row", { name: "Task 40" });
    last.scrollIntoView({ block: "end" });
    expect(box(last).bottom).toBeLessThanOrEqual(box(nav).top);
    expect(document.elementFromPoint(195, box(last).top + 4)?.closest("[role=row]")).toBe(
      last,
    );
    queue.add({ title: "Task saved", tone: "success" });
    const toast = await screen.findByText("Task saved");
    await waitFor(() =>
      expect(box(toast.closest(".vps-toast") ?? toast).bottom).toBeLessThan(box(nav).top),
    );
    queue.clear();
  });

  it("is there at 640 px and not at 641 px, where the shell is as it was", async () => {
    await page.viewport(640, 800);
    const { rerender } = render(<App />, { wrapper: DocsProvider });
    await waitFor(() => expect(bar()).not.toBeNull());
    await page.viewport(641, 800);
    await waitFor(() => expect(bar()).toBeNull());
    const shell = () => document.querySelector(".vps-app-shell")?.outerHTML;
    const withBar = shell();
    rerender(<App hasBar={false} />);
    expect(shell()).toBe(withBar);
  });
});
