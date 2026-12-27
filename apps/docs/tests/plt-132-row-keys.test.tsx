// @vitest-environment jsdom
// J, K and X in the six collections, and letters left to the app (Linear PLT-132; ENG-006 §23.2).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Board,
  BoardCard,
  BoardColumn,
  GroupBand,
  GroupedList,
  InboxItem,
  InboxList,
  List,
  ListRow,
  PlannerGrid,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@vps/ui";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** One row for each app letter of PRD-008 §5, so type-ahead would have somewhere to go. */
const letters = ["c", "a", "s", "d", "e", "l", "m", "h", "u", "x", "j", "k"];
const names = [
  "Bravo",
  "Papa",
  ...letters.map((letter) => `${letter.toUpperCase()}-row`),
];
const minutes = 480;

interface Collection {
  element: ReactElement;
  /** Whether the collection has a selection for X to change. */
  hasSelection: boolean;
}

const listRows = (from: number, to?: number) =>
  names.slice(from, to).map((name) => <ListRow key={name} id={name} title={name} />);

const collections: Record<string, Collection> = {
  List: {
    hasSelection: true,
    element: (
      <List aria-label="Rows" selectionMode="multiple">
        {listRows(0)}
      </List>
    ),
  },
  GroupedList: {
    hasSelection: true,
    element: (
      <GroupedList aria-label="Rows">
        <GroupBand label="Group">{listRows(0)}</GroupBand>
      </GroupedList>
    ),
  },
  Table: {
    hasSelection: true,
    element: (
      <Table aria-label="Rows" selectionMode="multiple">
        <TableHeader>
          <TableColumn isRowHeader>Name</TableColumn>
        </TableHeader>
        <TableBody>
          {names.map((name) => (
            <TableRow key={name} id={name} textValue={name}>
              <TableCell>{name}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ),
  },
  Board: {
    hasSelection: false,
    element: (
      <Board aria-label="Rows">
        <BoardColumn status="todo">
          {names.map((name) => (
            <BoardCard key={name} id={name} taskKey={name} title={name} status="todo" />
          ))}
        </BoardColumn>
      </Board>
    ),
  },
  InboxList: {
    hasSelection: false,
    element: (
      <InboxList aria-label="Rows">
        {names.map((name) => (
          <InboxItem
            key={name}
            id={name}
            title={name}
            actor={{ name: "Ada Lovelace" }}
            action="commented"
            time="2026-12-14T09:00:00Z"
          />
        ))}
      </InboxList>
    ),
  },
  PlannerGrid: {
    hasSelection: true,
    element: (
      <PlannerGrid
        aria-label="Rows"
        weeks={[
          { id: "w1", startDate: day("2026-12-14"), label: "W1", capacityMinutes: 2400 },
        ]}
        rows={names.map((name) => ({
          id: name,
          name,
          cells: { w1: { committedMinutes: minutes } },
        }))}
      />
    ),
  },
};

/** The stop for a name: its row, or its one cell in the planner. */
function stop(name: string): HTMLElement {
  const planner = document.querySelector<HTMLElement>(`[data-cell-key="${name}:w1"]`);
  const row = document.querySelector<HTMLElement>(`[role="row"][data-key="${name}"]`);
  return (planner ?? row) as HTMLElement;
}

const press = (key: string) => {
  const target = document.activeElement as Element;
  fireEvent.keyDown(target, { key });
  fireEvent.keyUp(target, { key });
};

describe.each(Object.entries(collections))(
  "PLT-132 %s",
  (_name, { element, hasSelection }) => {
    it("moves down with J and up with K", () => {
      render(provided(element));
      stop("Bravo").focus();
      press("j");
      expect(document.activeElement).toBe(stop("Papa"));
      press("J");
      expect(document.activeElement).toBe(stop("C-row"));
      press("k");
      expect(document.activeElement).toBe(stop("Papa"));
    });

    it(
      hasSelection
        ? "toggles the focused row with X"
        : "leaves X to the app: no selection",
      () => {
        const onApp = vi.fn();
        document.addEventListener("keydown", onApp);
        render(provided(element));
        stop("Papa").focus();
        press("x");
        if (hasSelection) {
          expect(stop("Papa").getAttribute("aria-selected")).toBe("true");
          press("x");
          expect(stop("Papa").getAttribute("aria-selected")).toBe("false");
        } else {
          expect(onApp).toHaveBeenCalledTimes(1);
        }
        expect(document.activeElement).toBe(stop("Papa"));
        expect(screen.queryByRole("dialog")).toBeNull();
        document.removeEventListener("keydown", onApp);
      },
    );

    it("gives every other letter to the app, and does not move the row", () => {
      const heard: string[] = [];
      const onApp = (event: KeyboardEvent) => {
        if (!event.defaultPrevented) heard.push(event.key);
      };
      document.addEventListener("keydown", onApp);
      render(provided(element));
      stop("Papa").focus();
      const own = ["c", "a", "s", "d", "e", "l", "m", "h", "u"];
      for (const letter of own) {
        press(letter);
        expect(document.activeElement).toBe(stop("Papa"));
      }
      expect(heard).toEqual(own);
      document.removeEventListener("keydown", onApp);
    });

    it("leaves J, K and X alone with a modifier", () => {
      render(provided(element));
      stop("Papa").focus();
      for (const key of ["j", "k", "x"]) {
        fireEvent.keyDown(stop("Papa"), { key, ctrlKey: true });
        fireEvent.keyDown(stop("Papa"), { key, metaKey: true });
      }
      expect(document.activeElement).toBe(stop("Papa"));
      expect(stop("Papa").getAttribute("aria-selected")).not.toBe("true");
    });
  },
);

describe("PLT-132 text fields inside a collection", () => {
  it("types J, K and X in a field in a row, and in a field in a table cell", () => {
    render(
      provided(
        <>
          <List aria-label="Rows" selectionMode="multiple">
            <ListRow id="one" title="One" trailing={<input aria-label="In a row" />} />
            <ListRow id="two" title="Two" />
          </List>
          <Table aria-label="Table" selectionMode="multiple">
            <TableHeader>
              <TableColumn isRowHeader>Name</TableColumn>
            </TableHeader>
            <TableBody>
              <TableRow id="three" textValue="Three">
                <TableCell>
                  <input aria-label="In a cell" />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </>,
      ),
    );
    for (const name of ["In a row", "In a cell"]) {
      const field = screen.getByRole("textbox", { name });
      // The first focus to enter a grid goes to its row, so the field is focused from there.
      act(() => field.focus());
      act(() => field.focus());
      for (const key of ["j", "k", "x"]) {
        // `false` would mean that something took the letter from the field.
        expect(fireEvent.keyDown(field, { key })).toBe(true);
        expect(document.activeElement).toBe(field);
      }
    }
    expect(document.querySelector('[aria-selected="true"]')).toBeNull();
  });
});
