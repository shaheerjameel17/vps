// @vitest-environment jsdom
// Daily load against capacity (Linear PLT-140; ENG-006 §23.2).
import { cleanup, render, screen, within } from "@testing-library/react";
import { DayLoadStrip, type DayLoad } from "@vps/ui";
import { afterEach, expect, it } from "vitest";
import { day } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

const projects = [
  { id: "new", name: "Harbour audit", color: "4", isNew: true },
  { id: "nwh", name: "Northwind Portal", color: "1" },
] as const;
const days: readonly DayLoad[] = [
  { date: day("2026-12-24"), capacityMinutes: 480, minutes: { nwh: 360, new: 240 } },
  {
    date: day("2026-12-25"),
    capacityMinutes: 0,
    minutes: {},
    closedLabel: "Public holiday",
  },
  { date: day("2026-12-26"), capacityMinutes: 0, minutes: {} },
  { date: day("2026-12-28"), capacityMinutes: 480, minutes: { nwh: 480 } },
];
const strip = (props = {}) =>
  render(
    provided(
      <DayLoadStrip aria-label="Load" days={days} projects={projects} {...props} />,
      { locale: "en-GB", today: day("2026-12-14") },
    ),
  );

it("says every day in words: load, capacity, projects, the new one and what is over", () => {
  strip();
  const [list] = screen.getAllByRole("list");
  expect(
    within(list as HTMLElement)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    "Thu 24 Dec: 10 h of 8 h, Northwind Portal 6 h, Harbour audit (new) 4 h, Over capacity by 2 h",
    "Fri 25 Dec: Public holiday",
    "Sat 26 Dec: Not a working day",
    "Mon 28 Dec: 8 h of 8 h, Northwind Portal 8 h",
  ]);
});

it("draws load and capacity on one scale, with the new allocation on top", () => {
  strip();
  const first = document.querySelector(".vps-day-load__day") as HTMLElement;
  const share = (selector: string) =>
    [...first.querySelectorAll<HTMLElement>(selector)].map((part) =>
      Number(part.style.getPropertyValue("--share")),
    );
  expect(share(".vps-day-load__part")).toEqual([0.6, 0.4]);
  expect(share(".vps-day-load__capacity")).toEqual([0.8]);
  const top = first.querySelector(".vps-day-load__part:nth-child(2)");
  expect(top?.hasAttribute("data-new")).toBe(true);
});

it("shows a day over capacity with an icon and a label, not by colour alone", () => {
  strip();
  expect(document.querySelectorAll(".vps-day-load__alert svg")).toHaveLength(1);
  const over = screen.getByRole("list", { name: "Over capacity" });
  expect(over.textContent).toBe("Thu 24 Dec +2 h");
});

it("says nothing about capacity when no day is over, and takes odd numbers as nothing", () => {
  strip({
    days: [
      {
        date: day("2026-12-24"),
        capacityMinutes: 480,
        minutes: { nwh: Number.NaN, new: -60, unknown: 900 },
      },
    ],
  });
  expect(screen.queryByText("Over capacity")).toBeNull();
  expect(screen.getByText("Thu 24 Dec: 0 m of 8 h")).toBeTruthy();
});

it("draws nothing for no days, and leaves out a date that is not a day", () => {
  strip({ days: [{ ...days[0], date: "2026-02-31" as DayLoad["date"] }] });
  expect(document.querySelectorAll(".vps-day-load__day")).toHaveLength(0);
  expect(screen.getByRole("group", { name: "Load" })).toBeTruthy();
});
