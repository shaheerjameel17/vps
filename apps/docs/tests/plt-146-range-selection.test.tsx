// @vitest-environment jsdom
// Shift ranges in controlled collections (Linear PLT-146; ENG-006 §23.2). React Aria keeps the
// range's anchor on the selection object it reports, so a list that is handed a plain set back
// must not lose it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  TableCell,
  GroupBand,
  GroupedList,
  List,
  ListRow,
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  TableRow,
  type Selection,
} from "@vps/ui";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

const ids = ["1", "2", "3", "4", "5", "6"];

interface Collection {
  selectedKeys?: Selection;
  onSelectionChange?: (keys: Set<string>) => void;
}

const rows = (from: number, to: number) =>
  ids.slice(from, to).map((id) => <ListRow key={id} id={id} title={`Row ${id}`} />);

const collections: Record<string, (props: Collection) => ReactNode> = {
  List: (props) => (
    <List aria-label="Rows" selectionMode="multiple" {...props}>
      {rows(0, 6)}
    </List>
  ),
  GroupedList: (props) => (
    <GroupedList aria-label="Rows" {...props}>
      <GroupBand label="First" count={3}>
        {rows(0, 3)}
      </GroupBand>
      <GroupBand label="Second" count={3}>
        {rows(3, 6)}
      </GroupBand>
    </GroupedList>
  ),
  Table: (props) => (
    <Table aria-label="Rows" selectionMode="multiple" {...props}>
      <TableHeader>
        <TableColumn isRowHeader>Name</TableColumn>
      </TableHeader>
      <TableBody>
        {ids.map((id) => (
          <TableRow key={id} id={id} textValue={`Row ${id}`}>
            <TableCell>{`Row ${id}`}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

function Controlled({ of }: { of: (props: Collection) => ReactNode }) {
  const [keys, setKeys] = useState<Selection>(new Set<string>());
  return (
    <>
      {/* A copy on every render, as an app that keeps an array would hand over. */}
      {of({ selectedKeys: new Set(keys), onSelectionChange: setKeys })}
      <button type="button" onClick={() => setKeys(new Set())}>
        Clear from outside
      </button>
    </>
  );
}

const row = (id: string) =>
  screen
    .getAllByRole("row")
    .find((element) => element.getAttribute("data-key") === id) as HTMLElement;
const checked = () =>
  ids.filter((id) => row(id).getAttribute("aria-selected") === "true");

describe.each(Object.entries(collections))("PLT-146 %s", (_name, of) => {
  it.each([
    ["controlled", <Controlled key="c" of={of} />],
    ["uncontrolled", <div key="u">{of({})}</div>],
  ])("selects rows 2 to 5 with Shift+click, %s", (_kind, element) => {
    render(provided(element));
    fireEvent.click(row("2"));
    expect(checked()).toEqual(["2"]);
    fireEvent.click(row("5"), { shiftKey: true });
    expect(checked()).toEqual(["2", "3", "4", "5"]);
    // The anchor stays on row 2, so the range can shrink again.
    fireEvent.click(row("3"), { shiftKey: true });
    expect(checked()).toEqual(["2", "3"]);
  });

  it("clears from outside, and starts a new range after that", () => {
    render(provided(<Controlled of={of} />));
    fireEvent.click(row("2"));
    fireEvent.click(row("5"), { shiftKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Clear from outside" }));
    expect(checked()).toEqual([]);
    fireEvent.click(row("4"));
    fireEvent.click(row("6"), { shiftKey: true });
    expect(checked()).toEqual(["4", "5", "6"]);
  });

  it("extends the range with Shift+Arrow when it is controlled", () => {
    render(provided(<Controlled of={of} />));
    fireEvent.click(row("2"));
    row("2").focus();
    for (const id of ["2", "3"]) {
      fireEvent.keyDown(row(id), { key: "ArrowDown", shiftKey: true });
      fireEvent.keyUp(row(id), { key: "ArrowDown", shiftKey: true });
    }
    expect(checked()).toEqual(["2", "3", "4"]);
  });
});
