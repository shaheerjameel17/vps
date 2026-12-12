// @vitest-environment jsdom
// PLT-109 tests for A-14 (Table loading announcement) and A-16 (GroupedList bulk-bar Clear focus).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  GroupBand,
  GroupedList,
  ListRow,
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  VultoProvider,
} from "@vps/ui";
import { announcementSpacingMs } from "@vps/ui/internal";

function LoadingProjectsTable({
  isPending = true,
  loadingLabel,
  loadingRowCount = 4,
}: {
  isPending?: boolean;
  loadingLabel?: string;
  loadingRowCount?: number;
}) {
  return (
    <VultoProvider platform="other">
      <Table
        aria-label="Projects"
        isPending={isPending}
        loadingLabel={loadingLabel}
        loadingRowCount={loadingRowCount}
      >
        <TableHeader>
          <TableColumn id="name" isRowHeader>
            Project
          </TableColumn>
        </TableHeader>
        <TableBody items={[]}>{() => <></>}</TableBody>
      </Table>
    </VultoProvider>
  );
}

describe("PLT-109 A-14 Table loading announcement", () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.querySelectorAll(".vps-announcer").forEach((el) => el.remove());
  });

  it("announces 'Loading <loadingLabel>' once through the persistent announcer without an empty role=status region", () => {
    vi.useFakeTimers();

    const { rerender } = render(<LoadingProjectsTable loadingLabel="Projects" />);
    const grid = screen.getByRole("grid", { name: "Projects" });
    expect(grid.getAttribute("aria-busy")).toBe("true");
    expect(grid.querySelector('[role="status"]')).toBeNull();

    const region = document.querySelector(".vps-announcer");
    expect(region).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(region?.textContent).toBe("Loading Projects");

    // Re-rendering with the same loadingLabel must not queue or re-announce it.
    const replaceSpy = vi.spyOn(region as HTMLElement, "replaceChildren");
    rerender(<LoadingProjectsTable loadingLabel="Projects" loadingRowCount={6} />);
    act(() => {
      vi.advanceTimersByTime(announcementSpacingMs * 2);
    });
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(region?.textContent).toBe("Loading Projects");
  });

  it("falls back to 'Loading' when loadingLabel is omitted", () => {
    vi.useFakeTimers();
    render(<LoadingProjectsTable />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(document.querySelector(".vps-announcer")?.textContent).toBe("Loading");
  });
});

describe("PLT-109 A-16 GroupedList bulk bar Clear restores focus", () => {
  afterEach(() => {
    cleanup();
    document.querySelectorAll(".vps-announcer").forEach((el) => el.remove());
  });

  it("returns focus to the last focused row after Clear unmounts the bulk bar", () => {
    render(
      <VultoProvider platform="other">
        <GroupedList aria-label="Tasks" defaultSelectedKeys={new Set(["a", "b"])}>
          <GroupBand label="In progress" count={2}>
            <ListRow id="a" title="First task" />
            <ListRow id="b" title="Second task" />
          </GroupBand>
        </GroupedList>
      </VultoProvider>,
    );

    const rows = document.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]');
    const secondRow = rows[1] as HTMLElement;
    secondRow.focus();
    expect(document.activeElement).toBe(secondRow);

    const clearBtn = screen.getByRole("button", { name: "Clear" });
    clearBtn.focus();
    fireEvent.click(clearBtn);

    expect(screen.queryByRole("toolbar", { name: "Bulk actions" })).toBeNull();
    expect(document.activeElement).toBe(secondRow);
  });

  it("returns focus to the grid container when no row was previously focused", () => {
    render(
      <VultoProvider platform="other">
        <GroupedList aria-label="Tasks" defaultSelectedKeys={new Set(["a"])}>
          <GroupBand label="In progress" count={1}>
            <ListRow id="a" title="First task" />
          </GroupBand>
        </GroupedList>
      </VultoProvider>,
    );

    const grid = screen.getByRole("grid", { name: "Tasks" });
    const clearBtn = screen.getByRole("button", { name: "Clear" });
    clearBtn.focus();
    fireEvent.click(clearBtn);

    expect(screen.queryByRole("toolbar", { name: "Bulk actions" })).toBeNull();
    // Calling grid.focus() delegates into the first row under React Aria GridList.
    expect(grid.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });
});
