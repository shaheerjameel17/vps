// @vitest-environment jsdom
// Board keyboard robustness, typed dates and durations (Linear PLT-86; ENG-006 §19.6, §19.7;
// audit findings A-06, A-07 and A-16). The first test of each group is the audit's probe.
// Keyboard walks are the stories' play functions.
import { cleanup, render, screen } from "@testing-library/react";
import {
  Board,
  BoardCard,
  BoardColumn,
  DateChip,
  DateCell,
  DurationCell,
  InboxItem,
  InboxList,
  parseBusinessDate,
  Table,
  TableBody,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  type BusinessDate,
  type Instant,
} from "@vps/ui";
import {
  boardCardDescription,
  formatChipDate,
  formatDuration,
  formatFullTime,
  formatRelativeTime,
} from "@vps/ui/internal";
import { type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

const today = day("2026-12-09");
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** A value as it might arrive from a server, whatever the types say. */
const sent = (value: unknown) => value as BusinessDate;

const card = (id: string, extra: Partial<Parameters<typeof BoardCard>[0]> = {}) => (
  <BoardCard id={id} taskKey={id} title={`Task ${id}`} status="todo" {...extra} />
);

const gridStops = () =>
  [...document.querySelectorAll<HTMLElement>('[role="grid"]')].filter(
    (grid) => grid.tabIndex === 0 && !grid.hidden,
  );

describe("PLT-86 board registration (A-06)", () => {
  it("keeps one tab stop when the columns are inside a Fragment", () => {
    render(
      <Board aria-label="Tasks">
        <>
          <BoardColumn status="todo">{card("a")}</BoardColumn>
          <BoardColumn status="done">{card("b")}</BoardColumn>
        </>
      </Board>,
    );
    expect(gridStops().map((grid) => grid.getAttribute("aria-label"))).toEqual([
      "Todo tasks",
    ]);
  });

  it("counts cards only, however they are wrapped", () => {
    const Two = () => (
      <>
        {card("a")}
        {card("b")}
      </>
    );
    render(
      <Board aria-label="Tasks">
        <BoardColumn status="todo">
          <Two />
          {null}
          {false}
          {card("c")}
        </BoardColumn>
      </Board>,
    );
    expect(screen.getByRole("group", { name: "Todo, 3 tasks" })).toBeTruthy();
  });

  it("shows the ghost + and no grid for a wrapper that renders no card", () => {
    const None = (): ReactNode => null;
    render(
      <BoardColumn status="todo" onAdd={() => undefined}>
        <None />
      </BoardColumn>,
    );
    expect(screen.getByRole("group", { name: "Todo, 0 tasks" })).toBeTruthy();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Add the first task to Todo" }),
    ).toBeTruthy();
  });

  it("moves the tab stop when the cards that held it are removed", () => {
    const board = (first: boolean) => (
      <Board aria-label="Tasks">
        <BoardColumn status="todo">{first ? card("a") : null}</BoardColumn>
        <BoardColumn status="done">{card("b")}</BoardColumn>
      </Board>
    );
    const { rerender } = render(board(true));
    rerender(board(false));
    expect(gridStops().map((grid) => grid.getAttribute("aria-label"))).toEqual([
      "Done tasks",
    ]);
    rerender(board(true));
    expect(gridStops().map((grid) => grid.getAttribute("aria-label"))).toEqual([
      "Todo tasks",
    ]);
  });

  it("takes its columns and cards from items", () => {
    render(
      <Board aria-label="Tasks" items={[{ id: "todo" as const }]}>
        {({ id }) => (
          <BoardColumn status={id} items={[{ id: "a" }, { id: "b" }]}>
            {(task) => card(task.id)}
          </BoardColumn>
        )}
      </Board>,
    );
    expect(screen.getByRole("group", { name: "Todo, 2 tasks" })).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(gridStops()).toHaveLength(1);
  });
});

describe("PLT-86 business dates (A-07)", () => {
  it("renders a card with a timestamp due date as No date, and does not throw", () => {
    render(
      provided(
        <Board aria-label="Tasks">
          <BoardColumn status="todo">
            {card("a", { dueDate: sent("2026-12-10T09:00:00Z") })}
          </BoardColumn>
        </Board>,
        { today },
      ),
    );
    const row = screen.getByRole("row");
    expect(row.querySelector(".vps-date-chip[data-invalid]")?.textContent).toBe(
      "No date",
    );
    expect(row.querySelector(".vps-date-chip")?.hasAttribute("data-tone")).toBe(false);
    expect(row.querySelector("time")).toBeNull();
    expect(row.querySelector(".vps-board-card__description")?.textContent).toBe(
      "Todo. No date",
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("parses a day on the calendar and nothing else", () => {
    for (const value of ["2026-12-09", "2028-02-29", "0099-01-01", "9999-12-31"]) {
      expect(parseBusinessDate(value), value).toBe(value);
    }
    const bad: unknown[] = [
      "",
      " 2026-12-09",
      "2026-12-9",
      "2026-02-30",
      "2027-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-12-09T10:00:00Z",
      "12 Dec 2026",
      null,
      undefined,
      20261209,
      new Date(),
      { date: "2026-12-09" },
    ];
    for (const value of bad) expect(parseBusinessDate(value), String(value)).toBeNull();
  });

  const invalid: [string, unknown][] = [
    ["a timestamp", "2026-12-11T09:00:00Z"],
    ["an empty string", ""],
    ["an impossible date", "2026-02-30"],
    ["a number", 20261211],
    ["a Date", new Date(0)],
    ["an object", {}],
    ["an object with no prototype", Object.create(null)],
  ];

  it.each(invalid)("shows No date for %s", (_what, value) => {
    const markup = renderToStaticMarkup(
      <>
        <DateChip date={sent(value)} />
        <DateChip date={sent(value)} onPress={() => undefined} />
        <Table aria-label="Dates">
          <TableHeader>
            <TableColumn id="name" isRowHeader>
              Name
            </TableColumn>
            <TableColumn id="date">Date</TableColumn>
          </TableHeader>
          <TableBody>
            <TableRow id="a" textValue="A">
              <TextCell>A</TextCell>
              <DateCell date={sent(value)} />
            </TableRow>
          </TableBody>
        </Table>
      </>,
    );
    expect(markup).not.toContain("data-tone");
    expect(markup).not.toContain("<time");
    expect(
      boardCardDescription(
        { status: "todo", dueDate: sent(value), createdOn: sent(value) },
        { today },
      ),
    ).toBe("Todo. No date. No date");
  });

  it("shows No date for a required date that is missing", () => {
    render(<DateChip date={sent(undefined)} />);
    expect(screen.getByText("No date")).toBeTruthy();
  });

  it("reads null in an optional date as not set", () => {
    expect(
      boardCardDescription({
        status: "todo",
        dueDate: sent(null),
        createdOn: sent(null),
      }),
    ).toBe("Todo");
  });

  it("keeps a good date when today is bad", () => {
    expect(formatChipDate(day("2026-12-11"), sent("tomorrow"))).toMatch(/^11 Dec/);
    expect(() =>
      render(provided(<DateChip date={day("2026-12-11")} />, { today: sent("never") })),
    ).not.toThrow();
  });

  it("warns once for each bad value, however often it renders", () => {
    const chip = <DateChip date={sent("2026-04-31")} />;
    const { rerender } = render(chip);
    rerender(<DateChip date={sent("2026-04-31")} />);
    expect(formatChipDate(sent("2026-04-31"))).toBe("No date");
    expect(warn).toHaveBeenCalledTimes(1);
    // The value is not written: it may be anything a server sent.
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("2026-04-31");
  });

  it("says nothing in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    render(<DateChip date={sent("2026-06-31")} />);
    expect(screen.getByText("No date")).toBeTruthy();
    expect(warn).not.toHaveBeenCalled();
  });

  const badTimes: unknown[] = [
    "",
    "yesterday",
    "2026-12-09",
    "2026-12-09T10:00:00",
    "2026-02-30T10:00:00Z",
    new Date(Number.NaN),
    Number.NaN,
    null,
    {},
  ];

  it("reads a time that is not an instant as No date", () => {
    for (const value of badTimes) {
      expect(formatRelativeTime(value as Instant), String(value)).toBe("No date");
      expect(formatFullTime(value as Instant), String(value)).toBe("No date");
    }
    for (const value of ["2026-12-09T10:00:00Z", "2026-12-09T10:00+05:30"] as const) {
      expect(formatFullTime(value)).not.toBe("No date");
    }
  });

  it("keeps a good time when now is bad", () => {
    expect(
      formatRelativeTime(new Date(2020, 0, 1), { now: "soon" as Instant }),
    ).toContain("2020");
  });

  it("renders an inbox item with a bad time", () => {
    render(
      <InboxList aria-label="Inbox">
        <InboxItem
          id="a"
          title="NWH-131"
          actor={{ name: "Ada Lovelace" }}
          action="commented"
          time={"not a time" as Instant}
        />
      </InboxList>,
    );
    const row = screen.getByRole("row");
    expect(row.querySelector("time")).toBeNull();
    expect(row.querySelector(".vps-inbox-item__time")?.textContent).toBe("No date");
  });
});

describe("PLT-86 durations (§19.6)", () => {
  it.each([
    [0, "0 m", "0:00"],
    [45, "45 m", "0:45"],
    [65, "1 h 5 m", "1:05"],
    [120, "2 h", "2:00"],
    [150, "2 h 30 m", "2:30"],
    [2400, "40 h", "40:00"],
    [-90, "−1 h 30 m", "−1:30"],
  ])("writes %i minutes as %s in prose and %s in a grid", (minutes, prose, grid) => {
    expect(formatDuration(minutes)).toBe(prose);
    expect(formatDuration(minutes, "grid")).toBe(grid);
  });

  it("describes a card's estimate in prose", () => {
    expect(boardCardDescription({ status: "todo", estimateMinutes: 150 })).toBe(
      "Todo. Estimate 2 h 30 m",
    );
  });

  it("draws 2:30 in a table and says 2 h 30 m", () => {
    // jsdom has none, and the table measures itself with it.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    render(
      <Table aria-label="Time">
        <TableHeader>
          <TableColumn id="name" isRowHeader>
            Name
          </TableColumn>
          <TableColumn id="time">Time</TableColumn>
        </TableHeader>
        <TableBody>
          <TableRow id="a" textValue="A">
            <TextCell>A</TextCell>
            <DurationCell minutes={150} />
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByText("2:30").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("gridcell", { name: "2 h 30 m" })).toBeTruthy();
  });
});
