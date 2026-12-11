// @vitest-environment jsdom
// PLT-106 Peek and list keyboard contract (Linear ENG-006 §7, §19.7, §20.3; PRD-008 §4, §5;
// audit A-08, A-33).
import {
  Board,
  BoardCard,
  BoardColumn,
  GroupedList,
  GroupBand,
  List,
  ListRow,
  PageHeader,
  PeekPanel,
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextField,
  usePeekList,
} from "@vps/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe("PLT-106 A-33 Breadcrumb landmarks, currentKind and Escape guard", () => {
  it("uses distinct default landmark names and aria-current kinds for PageHeader and PeekPanel", () => {
    render(
      provided(
        <>
          <PageHeader
            breadcrumb={[
              { id: "clients", label: "Clients", href: "#clients" },
              { id: "audit", label: "Q4 Platform Audit" },
            ]}
          />
          <PeekPanel
            defaultOpen
            breadcrumb={[
              { id: "audit", label: "Q4 Platform Audit", href: "#audit" },
              { id: "task", label: "DEL-214" },
            ]}
          >
            Details
          </PeekPanel>
        </>,
      ),
    );

    const pageNav = screen.getByRole("navigation", { name: "Breadcrumb" });
    const peekNav = screen.getByRole("navigation", { name: "Peek breadcrumb" });

    expect(pageNav.querySelector('[aria-current="page"]')?.textContent).toBe(
      "Q4 Platform Audit",
    );
    expect(peekNav.querySelector('[aria-current="location"]')?.textContent).toBe(
      "DEL-214",
    );
    expect(peekNav.querySelector('[aria-current="page"]')).toBeNull();
  });

  it("allows overriding breadcrumbLabel on both PageHeader and PeekPanel", () => {
    render(
      provided(
        <>
          <PageHeader
            breadcrumbLabel="Project path"
            breadcrumb={[{ label: "Clients" }, { label: "Audit" }]}
          />
          <PeekPanel
            defaultOpen
            breadcrumbLabel="Task path"
            breadcrumb={[{ label: "Audit" }, { label: "DEL-214" }]}
          >
            Details
          </PeekPanel>
        </>,
      ),
    );

    expect(screen.queryByRole("navigation", { name: "Project path" })).not.toBeNull();
    expect(screen.queryByRole("navigation", { name: "Task path" })).not.toBeNull();
  });

  it("ignores Escape in a text field outside PeekPanel, but closes on Escape outside text fields", () => {
    const onOpenChange = vi.fn();
    render(
      provided(
        <div>
          <TextField label="Filter" />
          <PeekPanel
            isOpen
            onOpenChange={onOpenChange}
            breadcrumb={[{ label: "Audit" }, { label: "DEL-214" }]}
          >
            Details
          </PeekPanel>
        </div>,
      ),
    );

    const input = screen.getByLabelText("Filter");
    input.focus();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: "DEL-214" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("PLT-106 A-08 onFocusedKeyChange on collections", () => {
  it("reports focused row keys and null on blur for List", () => {
    const onFocusedKeyChange = vi.fn();
    render(
      provided(
        <div>
          <List aria-label="Tasks" onFocusedKeyChange={onFocusedKeyChange}>
            <ListRow id="r1" title="First" />
            <ListRow id="r2" title="Second" />
          </List>
          <button type="button">Outside</button>
        </div>,
      ),
    );

    const [row0, row1] = screen.getAllByRole("row");
    if (!row0 || !row1) throw new Error("Expected two rows");
    row0.focus();
    row1.focus();
    screen.getByText("Outside").focus();

    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(1, "r1");
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(2, "r2");
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(3, null);
  });

  it("reports focused row keys for GroupedList", () => {
    const onFocusedKeyChange = vi.fn();
    render(
      provided(
        <GroupedList aria-label="Grouped tasks" onFocusedKeyChange={onFocusedKeyChange}>
          <GroupBand label="Todo" count={2}>
            <ListRow id="g-r1" title="Alpha" />
            <ListRow id="g-r2" title="Beta" />
          </GroupBand>
        </GroupedList>,
      ),
    );

    const [row0] = screen.getAllByRole("row");
    if (!row0) throw new Error("Expected a row");
    fireEvent.focusIn(row0);
    expect(onFocusedKeyChange).toHaveBeenCalledWith("g-r1");
  });

  it("reports focused row keys for Table body rows", () => {
    const onFocusedKeyChange = vi.fn();
    render(
      provided(
        <Table aria-label="Projects" onFocusedKeyChange={onFocusedKeyChange}>
          <TableHeader>
            <TableColumn id="name" isRowHeader>
              Name
            </TableColumn>
          </TableHeader>
          <TableBody>
            <TableRow id="t1" textValue="Row one">
              <TextCell>Row one</TextCell>
            </TableRow>
            <TableRow id="t2" textValue="Row two">
              <TextCell>Row two</TextCell>
            </TableRow>
          </TableBody>
        </Table>,
      ),
    );

    const [, row1, row2] = screen.getAllByRole("row");
    if (!row1 || !row2) throw new Error("Expected two body rows");
    // rows[0] is the header row; row1 and row2 are body rows.
    row1.focus();
    row2.focus();
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(1, "t1");
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(2, "t2");
  });

  it("reports focused card keys for Board", () => {
    const onFocusedKeyChange = vi.fn();
    render(
      provided(
        <Board aria-label="Board" onFocusedKeyChange={onFocusedKeyChange}>
          <BoardColumn status="todo">
            <BoardCard id="b1" taskKey="DEL-1" title="Justify" status="todo" />
            <BoardCard id="b2" taskKey="DEL-2" title="Keep" status="todo" />
          </BoardColumn>
        </Board>,
      ),
    );

    const [card0, card1] = screen.getAllByRole("row");
    if (!card0 || !card1) throw new Error("Expected two cards");
    card0.focus();
    card1.focus();
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(1, "b1");
    expect(onFocusedKeyChange).toHaveBeenNthCalledWith(2, "b2");
  });
});

function HookHarness() {
  const items = [
    { id: "a", title: "Alpha" },
    { id: "b", title: "Justify" },
    { id: "c", title: "Keep" },
  ];
  const [currentKey, setCurrentKey] = useState<string | null>("a");
  const peek = usePeekList({
    keys: items.map((i) => i.id),
    currentKey,
    onCurrentKeyChange: setCurrentKey,
  });
  const active = items.find((i) => i.id === currentKey);

  return (
    <div>
      <div ref={peek.listRef}>
        <List
          aria-label="Harness"
          onAction={peek.onAction}
          onFocusedKeyChange={peek.onFocusedKeyChange}
        >
          {items.map((item) => (
            <ListRow
              key={item.id}
              id={item.id}
              title={item.title}
              isCurrent={currentKey === item.id}
            />
          ))}
        </List>
      </div>
      {active ? (
        <PeekPanel
          isOpen
          onOpenChange={(open) => {
            if (!open) setCurrentKey(null);
          }}
          breadcrumb={[{ label: "Project" }, { label: active.title }]}
          onPrevious={peek.onPrevious}
          onNext={peek.onNext}
          isPreviousDisabled={peek.isPreviousDisabled}
          isNextDisabled={peek.isNextDisabled}
          returnFocus={peek.returnFocus}
        >
          {active.title}
        </PeekPanel>
      ) : null}
    </div>
  );
}

describe("PLT-106 usePeekList", () => {
  it("moves list focus when stepping J/K from the list and returns focus on Escape", () => {
    render(provided(<HookHarness />));

    const [row0, row1] = screen.getAllByRole("row");
    if (!row0 || !row1) throw new Error("Expected rows");
    row0.focus();
    expect(document.activeElement).toBe(row0);

    // Press J with focus on row 0 while "Justify" is in the list.
    fireEvent.keyDown(row0, { key: "j" });
    expect(screen.queryByRole("dialog", { name: "Justify" })).not.toBeNull();
    expect(document.activeElement).toBe(row1);

    // Press Escape to close Peek and return focus to row 1.
    fireEvent.keyDown(row1, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(row1);
  });
});
