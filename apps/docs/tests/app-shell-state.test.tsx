// @vitest-environment jsdom
// AppShell single-sidebar-instance test across the 800 px collapse boundary (PLT-94).
import { AppShell } from "@vps/ui";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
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
