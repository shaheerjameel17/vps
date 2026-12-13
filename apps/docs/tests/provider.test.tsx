// @vitest-environment jsdom
// VultoProvider and the curated public surface (Linear PLT-85; ENG-006 §19.7; audit A-03,
// A-04).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Board,
  BoardCard,
  BoardColumn,
  DateChip,
  InboxItem,
  InboxList,
  Keycap,
  VultoProvider,
} from "@vps/ui";
import * as ui from "@vps/ui";
import { afterEach, describe, expect, it } from "vitest";
import { day } from "../src/day";

afterEach(cleanup);

const due = day("2026-12-11");
const keys = () => screen.getByRole("group").getAttribute("aria-label");

describe("without a provider", () => {
  it("renders with defaults and does not throw", () => {
    render(
      <>
        <Keycap keys="Mod+K" />
        <DateChip date={due} />
        <InboxList aria-label="Inbox">
          <InboxItem
            id="a"
            title="NWH-1"
            actor={{ name: "Ada Lovelace" }}
            action="commented"
            time={new Date()}
          />
        </InboxList>
      </>,
    );
    expect(keys()).toBe("Control K");
    expect(screen.getByRole("row").getAttribute("aria-label")).toContain("Just now");
  });
});

describe("one locale", () => {
  const board = (
    <Board aria-label="Tasks">
      {(["todo", "done"] as const).map((status) => (
        <BoardColumn key={status} status={status}>
          <BoardCard id={status} taskKey={status} title="Task" status={status} />
        </BoardColumn>
      ))}
    </Board>
  );

  it("writes dates in the provider's locale", () => {
    render(
      <VultoProvider locale="de-DE" today={day("2026-12-09")}>
        <DateChip date={due} />
      </VultoProvider>,
    );
    expect(document.querySelector("time")?.textContent).toContain("Dez");
  });

  it.each([
    ["en-GB", "ArrowRight"],
    ["ar-EG", "ArrowLeft"],
  ])("moves a Board in %s to the next column with %s", (locale, key) => {
    render(<VultoProvider locale={locale}>{board}</VultoProvider>);
    const [first, second] = screen.getAllByRole("row");
    act(() => first?.focus());
    fireEvent.keyDown(first as HTMLElement, { key });
    expect(document.activeElement).toBe(second);
  });
});

describe("nesting", () => {
  it("keeps what an inner provider does not set", () => {
    render(
      <VultoProvider platform="mac" locale="en-US" today={day("2026-12-09")}>
        <VultoProvider>
          <Keycap keys="Mod+K" />
          <DateChip date={due} />
        </VultoProvider>
      </VultoProvider>,
    );
    expect(keys()).toBe("Command K");
    expect(document.querySelector("time")?.textContent).toBe("Dec 11");
    expect(document.querySelector(".vps-date-chip")?.getAttribute("data-tone")).toBe(
      "soon",
    );
  });

  it("takes the day from an inner now over an outer today", () => {
    render(
      <VultoProvider today={day("2026-12-09")}>
        <VultoProvider now={new Date(2026, 11, 20, 9, 0)}>
          <DateChip date={due} />
        </VultoProvider>
      </VultoProvider>,
    );
    expect(document.querySelector(".vps-date-chip")?.getAttribute("data-tone")).toBe(
      "overdue",
    );
  });
});

describe("public surface", () => {
  // Every value that is not the token API or the icon registry: a component, or what a
  // product cannot use one without. Adding to this list is a decision (A-04).
  const functions = [
    "createToastQueue",
    "formatDuration",
    "parseBusinessDate",
    "parseDuration",
    "parsePlannerCellKey",
    "plannerCellKey",
    "useCommandPaletteShortcut",
    "useIsModalOpen",
    "usePeekList",
  ];
  const vocabularies = [
    "priorities",
    "priorityLabels",
    "taskStatuses",
    "taskStatusLabels",
  ];

  it("exports no helper beyond the listed ones", () => {
    const helpers = Object.entries(ui)
      .filter(([name, value]) => typeof value === "function" && /^[a-z]/.test(name))
      .map(([name]) => name)
      .sort();
    expect(helpers).toEqual([...functions, "cssVar"].sort());
  });

  it("keeps the static surfaces and the bare popover inside", () => {
    for (const name of [
      "CheckboxMark",
      "DialogSurface",
      "ToastSurface",
      "PopoverSurface",
      "Popover",
      "TooltipContent",
      "OpenTooltips",
      "contrastPairs",
    ]) {
      expect(Object.keys(ui), name).not.toContain(name);
    }
    for (const name of [...vocabularies, "Skeleton", "Spinner", "VultoProvider"]) {
      expect(Object.keys(ui), name).toContain(name);
    }
  });
});
