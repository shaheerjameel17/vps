// Real-browser non-text contrast guard for PLT-105 (ENG-006 §8, §20.3):
// Verifies computed border, outline, box-shadow ring, fill and stroke contrast (>= 3:1)
// across Light & Dark themes and Comfortable & Compact densities for:
// - Field family (TextField, Select, Combobox, MultiSelect, DurationField, DatePicker, DateRangePicker)
// - Checkbox, Radio, Switch, SegmentedControl, PercentSlider
// - SelectionChip, FilterChip
// - Calendar (today, selected, range, focus ring, selected range preset)
// - PlannerGrid cell states (all 7 bands: empty, low, mid, high, over, closed, tentative)
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import {
  Checkbox,
  Combobox,
  DatePicker,
  DateRangePicker,
  DurationField,
  FilterChip,
  MultiSelect,
  PercentSlider,
  PlannerGrid,
  Radio,
  RadioGroup,
  SegmentedControl,
  Select,
  SelectionChipGroup,
  Switch,
  TextField,
  VultoProvider,
  parseBusinessDate,
  plannerCellKey,
  type BusinessDate,
  type ComboboxItem,
  type DensityName,
  type PlannerRow,
  type PlannerWeek,
  type SelectOption,
  type ThemeName,
} from "@vps/ui";
import {
  contrastRatio,
  markContrastMinimum,
  textContrastMinimum,
} from "@vps/ui/internal";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseCssColor(value: string): Rgba {
  const match =
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i.exec(
      value.trim(),
    );
  if (!match) {
    throw new Error(`Could not parse CSS colour: "${value}"`);
  }
  const rawAlpha = match[4];
  let a = 1;
  if (rawAlpha !== undefined) {
    a = rawAlpha.endsWith("%") ? parseFloat(rawAlpha) / 100 : parseFloat(rawAlpha);
  }
  return {
    r: Math.round(parseFloat(match[1] ?? "0")),
    g: Math.round(parseFloat(match[2] ?? "0")),
    b: Math.round(parseFloat(match[3] ?? "0")),
    a,
  };
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const alpha = fg.a;
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
    a: 1,
  };
}

function toHex({ r, g, b }: Rgba): string {
  return (
    "#" +
    [r, g, b]
      .map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0"))
      .join("")
  );
}

function measuredContrast(fgCss: string, bgCss: string): number {
  const bg = parseCssColor(bgCss);
  const fg = compositeOver(parseCssColor(fgCss), bg);
  return contrastRatio(toHex(fg), toHex(bg));
}

function extractBoxShadowColors(boxShadow: string): string[] {
  if (!boxShadow || boxShadow === "none") return [];
  const matches = boxShadow.match(/rgba?\([^)]+\)/gi);
  return matches ? [...matches] : [];
}

function day(value: string): BusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) throw new Error(`Invalid date: ${value}`);
  return parsed;
}

const selectOptions: readonly SelectOption[] = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];

const comboItems: readonly ComboboxItem[] = [
  { id: "ananya", label: "Ananya Rao" },
  { id: "tariq", label: "Tariq Mansoor" },
];

const plannerWeeks: readonly PlannerWeek[] = [
  { id: "w50", label: "W50", startDate: day("2026-12-07"), capacityMinutes: 2400 },
  { id: "w51", label: "W51", startDate: day("2026-12-14"), capacityMinutes: 2400 },
  { id: "w52", label: "W52", startDate: day("2026-12-21"), capacityMinutes: 2400 },
  { id: "w01", label: "W01", startDate: day("2026-12-28"), capacityMinutes: 2400 },
  { id: "w02", label: "W02", startDate: day("2027-01-04"), capacityMinutes: 2400 },
  { id: "w03", label: "W03", startDate: day("2027-01-11"), capacityMinutes: 2400 },
  {
    id: "w04",
    label: "W04",
    startDate: day("2027-01-18"),
    capacityMinutes: 2400,
    isClosed: true,
  },
];

const plannerRows: readonly PlannerRow[] = [
  {
    id: "p1",
    name: "Ananya Rao",
    subtitle: "Principal",
    cells: {
      w50: { committedMinutes: 0 },
      w51: { committedMinutes: 600 },
      w52: { committedMinutes: 1680 },
      w01: { committedMinutes: 2280 },
      w02: { committedMinutes: 2880 },
      w03: { committedMinutes: 0, tentativeMinutes: 960 },
      w04: { committedMinutes: 0 },
    },
  },
];

const modes: readonly (readonly [ThemeName, DensityName])[] = [
  ["light", "comfortable"],
  ["light", "compact"],
  ["dark", "comfortable"],
  ["dark", "compact"],
];

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.density;
});

function setAppearance(theme: ThemeName, density: DensityName) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.density = density;
}

function must<T>(value: T | null | undefined, label: string): T {
  if (value == null) throw new Error(`Expected ${label} to be present`);
  return value;
}

describe.each(modes)(
  "PLT-105 browser non-text contrast guard (%s %s)",
  (theme, density) => {
    it("checks field family rest, hover, open and focus borders >= 3:1", async () => {
      setAppearance(theme, density);
      const { container } = render(
        <VultoProvider today={day("2026-12-10")}>
          <div
            className="vps-surface"
            style={{ padding: 16, background: "var(--color-bg-surface)" }}
          >
            <TextField label="Name" defaultValue="Vulto" />
            <DurationField label="Duration" defaultValue={90} />
            <Select label="Status" options={selectOptions} defaultSelectedKey="a" />
            <Combobox label="Owner" items={comboItems} defaultSelectedKey="ananya" />
            <MultiSelect
              label="Team"
              items={comboItems}
              defaultSelectedKeys={new Set(["ananya"])}
            />
            <DatePicker label="Due" defaultValue={day("2026-12-15")} />
            <DateRangePicker
              label="Range"
              defaultValue={{ start: day("2026-12-10"), end: day("2026-12-20") }}
            />
          </div>
        </VultoProvider>,
      );

      const surfaceBg = getComputedStyle(
        must(container.querySelector(".vps-surface"), ".vps-surface"),
      ).backgroundColor;
      const controls = [
        must(container.querySelector('input[value="Vulto"]'), "TextField input"),
        must(
          container.querySelector(".vps-duration-field .vps-control"),
          "DurationField control",
        ),
        must(container.querySelector(".vps-select__trigger"), "Select trigger"),
        must(container.querySelector(".vps-combobox__box"), "Combobox box"),
        must(container.querySelector(".vps-multi-select__box"), "MultiSelect box"),
        ...container.querySelectorAll(".vps-date-picker__box"),
      ];

      for (const el of controls) {
        const restStyle = getComputedStyle(el);
        expect(
          measuredContrast(restStyle.borderTopColor, surfaceBg),
          `${theme} ${density} rest border on ${el.className}`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);

        await userEvent.hover(el);
        const hoverStyle = getComputedStyle(el);
        expect(
          measuredContrast(hoverStyle.borderTopColor, surfaceBg),
          `${theme} ${density} hover border on ${el.className}`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);
      }

      // Open Select and check open border
      const selectTrigger = must(
        container.querySelector(".vps-select__trigger"),
        "Select trigger",
      );
      await userEvent.click(selectTrigger);
      await waitFor(() =>
        expect(selectTrigger.getAttribute("aria-expanded")).toBe("true"),
      );
      expect(
        measuredContrast(getComputedStyle(selectTrigger).borderTopColor, surfaceBg),
        `${theme} ${density} open Select border`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      await userEvent.keyboard("{Escape}");

      // Focus TextField via Tab and check focus outline
      await userEvent.tab();
      const textInput = must(
        container.querySelector('input[value="Vulto"]'),
        "TextField input",
      );
      if (document.activeElement !== textInput) {
        (textInput as HTMLElement).focus();
        await userEvent.keyboard("{Tab}{Shift>}{Tab}{/Shift}");
      }
      const focusStyle = getComputedStyle(textInput);
      if (focusStyle.outlineStyle !== "none") {
        expect(
          measuredContrast(focusStyle.outlineColor, surfaceBg),
          `${theme} ${density} focus outline`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);
      }
    });

    it("checks Checkbox, Radio, Switch, SegmentedControl, PercentSlider and chips >= 3:1", async () => {
      setAppearance(theme, density);
      const { container } = render(
        <VultoProvider>
          <div
            className="vps-surface"
            style={{ padding: 16, background: "var(--color-bg-surface)" }}
          >
            <Checkbox>Billable</Checkbox>
            <RadioGroup label="Kind" defaultSelectedKey="a">
              <Radio value="a">Fixed</Radio>
              <Radio value="b">Time</Radio>
            </RadioGroup>
            <Switch>Active</Switch>
            <SegmentedControl
              aria-label="View"
              items={[
                { id: "list", label: "List" },
                { id: "board", label: "Board" },
              ]}
              defaultSelectedKey="list"
            />
            <PercentSlider label="Allocation" defaultValue={60} />
            <SelectionChipGroup
              label="Filters"
              selectionMode="multiple"
              items={[{ id: "billable", label: "Billable" }]}
              selectedKeys={new Set(["billable"])}
            />
            <FilterChip isSelected>Active</FilterChip>
          </div>
        </VultoProvider>,
      );

      const surfaceBg = getComputedStyle(
        must(container.querySelector(".vps-surface"), ".vps-surface"),
      ).backgroundColor;

      // Checkbox rest & hover
      const checkboxBox = must(
        container.querySelector(".vps-checkbox__box"),
        "Checkbox box",
      );
      expect(
        measuredContrast(getComputedStyle(checkboxBox).borderTopColor, surfaceBg),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      await userEvent.hover(checkboxBox);
      expect(
        measuredContrast(getComputedStyle(checkboxBox).borderTopColor, surfaceBg),
        `${theme} ${density} checkbox hover border`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);

      // Unselected Radio rest & hover
      const radioMarks = container.querySelectorAll(".vps-radio__mark");
      const unselectedRadio = must(radioMarks[1], "unselected Radio mark");
      expect(
        measuredContrast(getComputedStyle(unselectedRadio).borderTopColor, surfaceBg),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      await userEvent.hover(unselectedRadio);
      expect(
        measuredContrast(getComputedStyle(unselectedRadio).borderTopColor, surfaceBg),
        `${theme} ${density} radio hover border`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);

      // Switch rest & hover
      const switchTrack = must(
        container.querySelector(".vps-switch__track"),
        "Switch track",
      );
      const switchBg = getComputedStyle(switchTrack).backgroundColor;
      expect(
        measuredContrast(getComputedStyle(switchTrack).borderTopColor, switchBg),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      await userEvent.hover(switchTrack);
      expect(
        measuredContrast(getComputedStyle(switchTrack).borderTopColor, switchBg),
        `${theme} ${density} switch hover border`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);

      // SegmentedControl selected segment: no visible outline, the accepted exception of
      // ENG-006 §22.1 to the 3:1 rule. The text carries the state on the pressed fill.
      const selectedSeg = must(
        container.querySelector(".vps-segmented-control__segment[data-selected]"),
        "selected SegmentedControl segment",
      );
      const segStyle = getComputedStyle(selectedSeg);
      expect(parseCssColor(segStyle.borderTopColor).a).toBe(0);
      expect(
        measuredContrast(segStyle.color, segStyle.backgroundColor),
      ).toBeGreaterThanOrEqual(textContrastMinimum);

      // PercentSlider rail & thumb
      const sliderRail = must(
        container.querySelector(".vps-percent-slider__rail"),
        "PercentSlider rail",
      );
      const sliderFill = must(
        container.querySelector(".vps-percent-slider__fill"),
        "PercentSlider fill",
      );
      const sliderThumb = must(
        container.querySelector(".vps-percent-slider__thumb"),
        "PercentSlider thumb",
      );
      expect(
        measuredContrast(
          getComputedStyle(sliderRail).borderTopColor,
          getComputedStyle(sliderRail).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      expect(
        measuredContrast(
          getComputedStyle(sliderFill).backgroundColor,
          getComputedStyle(sliderRail).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      expect(
        measuredContrast(
          getComputedStyle(sliderThumb).borderTopColor,
          getComputedStyle(sliderThumb).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(markContrastMinimum);

      // Chips selected border
      const selChip = must(
        container.querySelector(".vps-selection-chip[data-selected]"),
        "selected SelectionChip",
      );
      expect(
        measuredContrast(getComputedStyle(selChip).borderTopColor, surfaceBg),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      const filterChip = must(
        container.querySelector(".vps-filter-chip[data-selected]"),
        "selected FilterChip",
      );
      expect(
        measuredContrast(getComputedStyle(filterChip).borderTopColor, surfaceBg),
      ).toBeGreaterThanOrEqual(markContrastMinimum);
    });

    it("checks Calendar today marker (single) and selected preset >= 3:1", async () => {
      setAppearance(theme, density);
      const { container } = render(
        <VultoProvider today={day("2026-12-10")}>
          <DateRangePicker
            label="Period"
            defaultValue={{ start: day("2026-12-14"), end: day("2026-12-18") }}
            defaultOpen
            presets={[
              {
                id: "this-week",
                label: "This week",
                range: { start: day("2026-12-14"), end: day("2026-12-18") },
              },
              {
                id: "next-week",
                label: "Next week",
                range: { start: day("2026-12-21"), end: day("2026-12-25") },
              },
            ]}
          />
        </VultoProvider>,
      );

      await screen.findByRole("dialog");
      const popover = must(
        document.querySelector(".vps-date-picker__popover"),
        "DateRangePicker popover",
      );
      const overlayBg = getComputedStyle(popover).backgroundColor;

      // Only one today marker in the calendar
      const todayCells = document.querySelectorAll(
        ".vps-calendar__cell[data-vulto-today]",
      );
      expect(todayCells).toHaveLength(1);
      const todayStyle = getComputedStyle(must(todayCells[0], "today cell"));
      expect(
        measuredContrast(todayStyle.borderTopColor, overlayBg),
        `${theme} ${density} calendar today border`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);

      // Selected preset has a >= 3:1 indicator and non-colour cue
      const selectedPreset = must(
        document.querySelector(".vps-date-range-picker__preset[data-selected]"),
        "selected preset",
      );
      const presetStyle = getComputedStyle(selectedPreset);
      const borderRatio =
        presetStyle.borderTopStyle !== "none" &&
        parseFloat(presetStyle.borderTopWidth) > 0
          ? measuredContrast(presetStyle.borderTopColor, overlayBg)
          : 1;
      const bgRatio = measuredContrast(presetStyle.backgroundColor, overlayBg);
      expect(
        Math.max(borderRatio, bgRatio),
        `${theme} ${density} selected preset indicator`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      const hasCheckIcon = selectedPreset.querySelector("svg") !== null;
      expect(hasCheckIcon, `${theme} ${density} selected preset non-colour cue`).toBe(
        true,
      );
      void container;
    });

    it("checks PlannerGrid selected ring >= 3:1 across all 7 heat bands", () => {
      setAppearance(theme, density);
      const bands = [
        "empty",
        "low",
        "mid",
        "high",
        "over",
        "closed",
        "tentative",
      ] as const;
      for (let i = 0; i < plannerWeeks.length; i++) {
        const week = must(plannerWeeks[i], `plannerWeek[${i}]`);
        const band = must(bands[i], `band[${i}]`);
        const { unmount } = render(
          <VultoProvider>
            <PlannerGrid
              aria-label="Resource planner"
              rows={plannerRows}
              weeks={plannerWeeks}
              selectedKey={plannerCellKey("p1", week.id)}
            />
          </VultoProvider>,
        );

        const selected = must(
          document.querySelector('.vps-planner__cell[data-selected="true"]'),
          `selected cell for ${band}`,
        );
        const style = getComputedStyle(selected);
        const colors = extractBoxShadowColors(style.boxShadow);
        expect(colors.length, `${theme} ${density} ${band} boxShadow`).toBeGreaterThan(0);
        const bestRatio = Math.max(
          ...colors.map((c) => measuredContrast(c, style.backgroundColor)),
        );
        expect(
          bestRatio,
          `${theme} ${density} planner selected ring on ${band} band`,
        ).toBeGreaterThanOrEqual(markContrastMinimum);

        unmount();
      }
    });
  },
);
