// @vitest-environment jsdom
// PLT-118: the small findings of the audit (A-37, A-40, A-42).
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  AvatarGroup,
  DatePicker,
  DateRangePicker,
  GroupBand,
  GroupedList,
  ListRow,
  PercentSlider,
  VultoProvider,
} from "@vps/ui";
import { userEvent } from "storybook/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

describe("A-37: every row chosen, with a collapsed group", () => {
  it("keeps the rows of the collapsed group when one row is unchecked", async () => {
    const onSelectionChange = vi.fn<(keys: Set<string>) => void>();
    render(
      provided(
        <GroupedList
          aria-label="Tasks"
          defaultSelectedKeys="all"
          onSelectionChange={onSelectionChange}
        >
          <GroupBand label="Open" count={2}>
            <ListRow id="a" title="First" />
            <ListRow id="b" title="Second" />
          </GroupBand>
          <GroupBand label="Done" count={2} defaultExpanded={false}>
            <ListRow id="c" title="Third" />
            <ListRow id="d" title="Fourth" />
          </GroupBand>
        </GroupedList>,
      ),
    );
    expect(screen.getByText("4 selected")).toBeTruthy();
    const first = screen.getByRole("row", { name: /First/ });
    await userEvent.click(within(first).getByRole("checkbox"));
    expect([...(onSelectionChange.mock.lastCall?.[0] ?? [])].sort()).toEqual([
      "b",
      "c",
      "d",
    ]);
    expect(screen.getByText("3 selected")).toBeTruthy();
  });
});

describe("A-42: inputs", () => {
  it("leaves the slider's value to the slider, so it is announced once", () => {
    render(provided(<PercentSlider label="Progress" defaultValue={40} />));
    expect(screen.getByText("40%").getAttribute("aria-live")).toBe("off");
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("40%");
  });

  it("marks the provider's holidays, and a picker's own instead when it has them", async () => {
    render(
      provided(
        <VultoProvider holidays={[{ date: day("2026-12-25"), label: "Winter day" }]}>
          <DatePicker label="Start" defaultValue={day("2026-12-09")} defaultOpen />
        </VultoProvider>,
      ),
    );
    expect(await screen.findByRole("button", { name: /25.*Winter day/ })).toBeTruthy();
    cleanup();
    render(
      provided(
        <VultoProvider holidays={[{ date: day("2026-12-25"), label: "Winter day" }]}>
          <DatePicker
            label="Start"
            defaultValue={day("2026-12-09")}
            holidays={[]}
            defaultOpen
          />
        </VultoProvider>,
      ),
    );
    await screen.findByRole("button", { name: /25/ });
    expect(screen.queryByRole("button", { name: /Winter day/ })).toBeNull();
  });

  it("names the calendar's buttons and presets in the reader's language", async () => {
    render(
      provided(
        <DateRangePicker
          label="Zeitraum"
          defaultOpen
          presets={[
            {
              id: "week",
              label: "Woche",
              range: { start: day("2026-12-07"), end: day("2026-12-11") },
            },
          ]}
        />,
        { locale: "de-DE" },
      ),
    );
    expect(await screen.findByRole("group", { name: "Zeiträume" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vorheriger Monat" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nächster Monat" })).toBeTruthy();
  });
});

describe("A-40: the avatar overflow", () => {
  it("has the same text size for one, two and three characters", () => {
    const people = Array.from({ length: 130 }, (_, index) => ({
      name: `Person ${index}`,
    }));
    render(provided(<AvatarGroup aria-label="Team" people={people} size="xs" />));
    const overflow = screen.getByRole("img", { name: "127 more" });
    expect(overflow.textContent).toBe("99+");
    expect(overflow.hasAttribute("data-chars")).toBe(false);
  });
});
