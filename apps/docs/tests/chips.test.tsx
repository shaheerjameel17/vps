// The Filter chip, Selection chip, Label chip, Status label and Date chip of PLT-61 (Linear
// ENG-006 §3.2, §6, §8, §13, §14, §16; PLT-32). Stylesheets are read as text and checked rule
// by rule, because a browser would apply exactly these rules; markup comes from the server
// renderer. Press, focus, arrow-key and Backspace behaviour belong to React Aria (ADR-013
// §4); the stories' play functions walk through it in a browser.
import { day } from "../src/day";
import {
  color,
  DateChip,
  FilterChip,
  LabelChip,
  ListFilter,
  SelectionChipGroup,
  StatusLabel,
  parseBusinessDate,
  type BusinessDate,
  VultoProvider,
} from "@vps/ui";
import {
  dateChipSoonDays,
  dateChipTone,
  dateChipTones,
  currentDate,
  dateChipName,
  formatChipDate,
  labelChipColors,
  resolvedThemes,
  statusLabelTones,
} from "@vps/ui/internal";
import { firstRuleDeclarations as rule, readComponentCss as sheet } from "./css";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

// The two chips share their pill, and each has a stylesheet for the rest (PLT-118).
const pill = sheet("internal/chip");
const filter = pill + sheet("FilterChip");
const selection = pill + sheet("SelectionChip");
const label = sheet("LabelChip");
const categorical = sheet("internal/categorical");
const status = sheet("StatusLabel");
const date = sheet("DateChip");

const markup = (element: React.ReactElement) => renderToStaticMarkup(element);
/** The text a screen reader would read: the markup with its tags removed. */
const spoken = (html: string) =>
  html
    .replaceAll(/<svg[\s\S]*?<\/svg>/g, "")
    .replaceAll(/<span class="vps-date-chip__visible"[\s\S]*?<\/time><\/span>/g, "")
    // A flex item is its own block to a screen reader, so a tag boundary is a break.
    .replaceAll(/<[^>]+>/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();

/** The hue in degrees and the saturation (0 to 1) of a warm colour, such as "#D92D20". */
function hueAndSaturation(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((at) =>
    parseInt(hex.slice(at, at + 2), 16),
  ) as [number, number, number];
  const range = red - Math.min(green, blue);
  return { hue: ((green - blue) / range) * 60, saturation: range / red };
}

describe("PLT-61 filter chip", () => {
  it("is a button that is pressed or not, on React Aria's ToggleButton", () => {
    const off = markup(<FilterChip>Assignee</FilterChip>);
    expect(off).toContain('type="button"');
    expect(off).toContain('aria-pressed="false"');
    expect(off).not.toContain("data-selected");
    const on = markup(<FilterChip isSelected>Assignee</FilterChip>);
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('data-selected="true"');
  });

  it("starts pressed from defaultSelected", () => {
    expect(markup(<FilterChip defaultSelected>Assignee</FilterChip>)).toContain(
      'aria-pressed="true"',
    );
  });

  it("names itself from its label, and shows an optional icon and count", () => {
    const html = markup(
      <FilterChip icon={ListFilter} count={3}>
        Assignee
      </FilterChip>,
    );
    expect(spoken(html)).toBe("Assignee 3");
    expect(html).toContain("vps-filter-chip__count");
    expect(html).toContain("width:var(--size-icon-sm)");
    expect(html).toContain("color:currentColor");
    const plain = markup(<FilterChip>Assignee</FilterChip>);
    expect(plain).not.toContain("<svg");
    expect(plain).not.toContain("vps-filter-chip__count");
  });

  it("shows a count of zero, because a number was given", () => {
    expect(spoken(markup(<FilterChip count={0}>Label</FilterChip>))).toBe("Label 0");
  });

  it("shows a check only while pressed, in place of its own icon (§8)", () => {
    const off = markup(<FilterChip icon={ListFilter}>Assignee</FilterChip>);
    expect(off).not.toContain("lucide-check");
    expect(off).toContain("lucide-list-filter");
    const on = markup(
      <FilterChip icon={ListFilter} isSelected>
        Assignee
      </FilterChip>,
    );
    expect(on).toContain("lucide-check");
    expect(on).not.toContain("lucide-list-filter");
    expect(on).toContain("width:var(--size-icon-sm)");
    expect(on).toContain("color:currentColor");
    expect(on.match(/<svg/g)).toHaveLength(1);
  });

  it("shows the check when pressed even without an icon, and none when unpressed", () => {
    expect(markup(<FilterChip defaultSelected>Assignee</FilterChip>)).toContain(
      "lucide-check",
    );
    expect(markup(<FilterChip>Assignee</FilterChip>)).not.toContain("<svg");
  });

  it("disables the control and marks it", () => {
    const html = markup(<FilterChip isDisabled>Assignee</FilterChip>);
    expect(html).toMatch(/\sdisabled=""/);
    expect(html).toContain('data-disabled="true"');
  });

  it("is a pill at size.control.sm with a quiet fill and hairline (§14.1, §22.2)", () => {
    const base = rule(filter, ".vps-filter-chip");
    expect(base.get("border-radius")).toBe("var(--radius-pill)");
    expect(base.get("block-size")).toBe("var(--size-control-sm)");
    expect(base.get("border")).toBe(
      "var(--border-width-default) solid var(--vps-chip-border)",
    );
    expect(base.get("--vps-chip-border")).toBe("var(--color-border-subtle)");
    expect(base.get("--vps-chip-bg")).toBe("var(--color-bg-subtle)");
    expect(base.get("font-weight")).toBe("var(--type-label-weight)");
    expect(base.get("font-size")).toBe("var(--type-label-size)");
  });

  it("styles hover, pressed, selected, focus-visible and disabled through React Aria's attributes", () => {
    expect(rule(filter, ".vps-filter-chip[data-hovered]").get("--vps-chip-bg")).toBe(
      "var(--color-bg-hover)",
    );
    expect(rule(filter, ".vps-filter-chip[data-pressed]").get("--vps-chip-bg")).toBe(
      "var(--color-bg-pressed)",
    );
    const selected = rule(filter, ".vps-filter-chip[data-selected]");
    expect(selected.get("--vps-chip-bg")).toBe("var(--color-bg-selected)");
    expect(selected.get("--vps-chip-border")).toBe("var(--color-border-selected)");
    const focus = rule(filter, ".vps-filter-chip[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("var(--focus-ring-offset)");
    expect(rule(filter, ".vps-filter-chip[data-disabled]").get("--vps-chip-text")).toBe(
      "var(--color-text-disabled)",
    );
  });

  it("does not use the accent for anything but the selection (§13.3)", () => {
    const accents = [...filter.matchAll(/--color-accent-[\w-]+/g)].map(([name]) => name);
    expect(new Set(accents)).toEqual(new Set(["--color-accent-border"]));
    expect(
      rule(filter, ".vps-filter-chip[data-selected][data-hovered]").get(
        "--vps-chip-border",
      ),
    ).toBe("var(--color-accent-border)");
  });

  it("gives the touch target on touch screens and stops the transition under reduced motion", () => {
    expect(filter).toMatch(/pointer: coarse[\s\S]*min-block-size: var\(--size-touch\)/);
    expect(filter).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none/);
  });
});

describe("PLT-61 selection chip", () => {
  const items = [
    { id: "design", label: "Design" },
    { id: "legal", label: "Legal", isDisabled: true },
  ];

  it("is a named grid of rows, on React Aria's TagGroup", () => {
    const html = markup(<SelectionChipGroup label="Teams" items={items} />);
    expect(html).toContain('role="grid"');
    expect(html).toContain('aria-label="Teams"');
    expect(html.match(/role="row"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Design"');
    expect(html).toContain('aria-label="Legal"');
  });

  it("is single selection by default and multiple when asked", () => {
    expect(markup(<SelectionChipGroup label="Teams" items={items} />)).not.toContain(
      "aria-multiselectable",
    );
    expect(
      markup(<SelectionChipGroup label="Teams" items={items} selectionMode="multiple" />),
    ).toContain('aria-multiselectable="true"');
  });

  it("marks the chosen chips, from defaultSelectedKey and selectedKey", () => {
    const some = markup(
      <SelectionChipGroup label="Teams" items={items} defaultSelectedKey="design" />,
    );
    expect(some).toContain('aria-selected="true"');
    expect(some).toContain('data-selected="true"');
    const none = markup(
      <SelectionChipGroup label="Teams" items={items} selectedKey={null} />,
    );
    expect(none).not.toContain('aria-selected="true"');
    expect(none).toContain('aria-selected="false"');
  });

  it("has no remove button unless the group can remove", () => {
    const fixed = markup(<SelectionChipGroup label="Teams" items={items} />);
    expect(fixed).not.toContain("vps-selection-chip__remove");
    expect(fixed).not.toContain('slot="remove"');
  });

  it("gives each chip a remove button whose name is Remove and the chip's label", () => {
    const html = markup(
      <SelectionChipGroup label="Teams" items={items} onRemove={() => undefined} />,
    );
    expect(html.match(/slot="remove"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Remove"');
    // aria-labelledby is the button itself, then the chip: "Remove Design".
    const labelledBy = [
      ...html.matchAll(
        /class="vps-selection-chip__remove"[^>]*aria-labelledby="([^"]+)"/g,
      ),
    ].map(([, ids = ""]) => ids.split(" "));
    expect(labelledBy).toHaveLength(2);
    for (const [self, chip] of labelledBy) {
      expect(html).toContain(`id="${self}"`);
      expect(html).toContain(`id="${chip}"`);
    }
    expect(html).toContain('data-allows-removing="true"');
  });

  it("marks a disabled chip and takes it out of the tab order", () => {
    const html = markup(
      <SelectionChipGroup label="Teams" items={items} defaultSelectedKey="design" />,
    );
    expect(html).toMatch(/data-key="legal"[^>]*aria-disabled="true"/);
    expect(html).toMatch(/tabindex="-1"[^>]*data-key="legal"/);
    const all = markup(
      <SelectionChipGroup
        label="Teams"
        items={items}
        isDisabled
        onRemove={() => undefined}
      />,
    );
    expect(all.match(/aria-disabled="true"/g)).toHaveLength(2);
    expect(all.match(/data-disabled="true"/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("shows a check only on selected chips, in place of their own icon (§8)", () => {
    const withIcons = [
      { id: "a", label: "Design", icon: ListFilter },
      { id: "b", label: "Legal", icon: ListFilter },
    ];
    const html = markup(
      <SelectionChipGroup
        label="Teams"
        items={withIcons}
        selectionMode="multiple"
        selectedKeys={new Set(["a"])}
      />,
    );
    const rows = html.split('role="row"').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("lucide-check");
    expect(rows[0]).not.toContain("lucide-list-filter");
    expect(rows[1]).not.toContain("lucide-check");
    expect(rows[1]).toContain("lucide-list-filter");
    const none = markup(
      <SelectionChipGroup label="Teams" items={items} selectedKey={null} />,
    );
    expect(none).not.toContain("lucide-check");
  });

  it("shows the check on a selected chip that has no icon of its own", () => {
    const html = markup(
      <SelectionChipGroup label="Teams" items={items} defaultSelectedKey="design" />,
    );
    expect(html.match(/lucide-check/g)).toHaveLength(1);
  });

  it("shows an optional icon before the label", () => {
    const html = markup(
      <SelectionChipGroup
        label="Teams"
        items={[{ id: "a", label: "Design", icon: ListFilter }]}
      />,
    );
    expect(html).toContain("width:var(--size-icon-sm)");
  });

  it("is the same pill as the filter chip (§14.1)", () => {
    const base = rule(selection, ".vps-selection-chip");
    expect(base.get("border-radius")).toBe("var(--radius-pill)");
    expect(base.get("block-size")).toBe("var(--size-control-sm)");
    expect(base.get("--vps-chip-border")).toBe("var(--color-border-subtle)");
    expect(base.get("--vps-chip-bg")).toBe("var(--color-bg-subtle)");
    const selected = rule(selection, ".vps-selection-chip[data-selected]");
    expect(selected.get("--vps-chip-bg")).toBe("var(--color-bg-selected)");
    expect(selected.get("--vps-chip-border")).toBe("var(--color-border-selected)");
  });

  it("has a remove button as tall as the chip, so it meets the 24 px target (§8)", () => {
    const remove = rule(selection, ".vps-selection-chip__remove");
    expect(remove.get("block-size")).toBe("var(--size-control-sm)");
    expect(remove.get("inline-size")).toBe("var(--size-control-sm)");
    expect(remove.get("border-radius")).toBe("var(--radius-pill)");
    expect(remove.get("margin-block")).toBe("calc(var(--border-width-default) * -1)");
  });

  it("styles focus-visible on the chip and on its remove button", () => {
    for (const selector of [
      ".vps-selection-chip[data-focus-visible]",
      ".vps-selection-chip__remove[data-focus-visible]",
    ]) {
      const focus = rule(selection, selector);
      expect(focus.get("outline")).toBe("var(--focus-ring)");
      expect(focus.get("outline-offset")).toBe("var(--focus-ring-offset)");
    }
  });
});

describe("PLT-61 label chip", () => {
  it("offers neutral and the ten categorical colours, by key", () => {
    expect([...labelChipColors]).toEqual([
      "neutral",
      ...Array.from({ length: 10 }, (_, index) => String(index + 1)),
    ]);
    expect(Object.keys(color.data.cat)).toHaveLength(10);
  });

  it("refuses a free colour at compile time (§13.3)", () => {
    // @ts-expect-error PLT-61: the dot colour is a key, never a colour value
    const free = <LabelChip color="#2344B8">Design</LabelChip>;
    // @ts-expect-error PLT-61: a CSS colour name is not a key either
    const named = <LabelChip color="red">Design</LabelChip>;
    expect([free, named]).toHaveLength(2);
  });

  it("is plain text with a decorative dot, and no control", () => {
    const html = markup(<LabelChip color="3">Research</LabelChip>);
    expect(spoken(html)).toBe("Research");
    expect(html).toContain('class="vps-label-chip__dot" aria-hidden="true"');
    expect(html).toContain('data-color="3"');
    expect(html).not.toMatch(/<button|role=|tabindex/);
  });

  it("is neutral unless told otherwise", () => {
    expect(markup(<LabelChip>Internal</LabelChip>)).toContain('data-color="neutral"');
    expect(rule(label, ".vps-label-chip").get("--vps-label-dot")).toBe(
      "var(--vps-cat-fg, var(--color-icon-muted))",
    );
  });

  it.each(labelChipColors.filter((one) => one !== "neutral"))(
    "colours the dot of key %s from its categorical token",
    (key) => {
      expect(
        rule(categorical, `.vps-label-chip[data-color="${key}"]`).get("--vps-cat-fg"),
      ).toBe(`var(--color-data-cat-${key}-fg)`);
    },
  );

  it("has a quiet fill and hairline (§22.2), a pill shape and the 22 px height derived from tokens (§13.3, §13.4)", () => {
    const base = rule(label, ".vps-label-chip");
    expect(base.get("background")).toBe("var(--color-bg-subtle)");
    expect(base.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-subtle)",
    );
    expect(base.get("border-radius")).toBe("var(--radius-pill)");
    expect(base.get("block-size")).toBe("var(--size-label)");
    expect(base.get("color")).toBe("var(--color-text-secondary)");
    expect(label).not.toMatch(/gradient\(/);
  });

  it("draws the dot as a circle of space.8", () => {
    const dot = rule(label, ".vps-label-chip__dot");
    expect(dot.get("inline-size")).toBe("var(--space-8)");
    expect(dot.get("block-size")).toBe("var(--space-8)");
    expect(dot.get("border-radius")).toBe("var(--radius-pill)");
  });
});

describe("PLT-61 status label", () => {
  it("has the six statuses of ENG-006 §3.2", () => {
    expect([...statusLabelTones]).toEqual([
      "neutral",
      "info",
      "success",
      "attention",
      "warning",
      "danger",
    ]);
  });

  it("always shows the text, and hides the dot from assistive technology (§8)", () => {
    const html = markup(<StatusLabel tone="warning">Blocked</StatusLabel>);
    expect(spoken(html)).toBe("Blocked");
    expect(html).toContain('class="vps-status-label__dot" aria-hidden="true"');
    expect(html).toContain('data-tone="warning"');
    expect(html).not.toMatch(/<button|tabindex/);
  });

  it("refuses to compile without the text, or with an unknown tone", () => {
    // @ts-expect-error PLT-61: the words are required, so colour is never the only signal
    const bare = <StatusLabel tone="success" />;
    // @ts-expect-error PLT-61: only the §3.2 statuses
    const unknown = <StatusLabel tone="purple">Done</StatusLabel>;
    expect([bare, unknown]).toHaveLength(2);
  });

  it("is neutral unless told otherwise", () => {
    expect(markup(<StatusLabel>Draft</StatusLabel>)).toContain('data-tone="neutral"');
  });

  // Warning and danger use their border colours: as dots, their icon colours look the same
  // (§23.2, PLT-151).
  it.each(statusLabelTones)("colours the %s dot from its status token", (tone) => {
    const part = tone === "warning" || tone === "danger" ? "border" : "icon";
    expect(
      rule(status, `.vps-status-label[data-tone="${tone}"]`).get("--vps-status-dot"),
    ).toBe(`var(--color-status-${tone}-${part})`);
  });

  it.each(["light", "dark"] as const)("keeps warning and danger apart in %s", (theme) => {
    const warning = hueAndSaturation(
      resolvedThemes[theme]["color.status.warning.border"],
    );
    const danger = hueAndSaturation(resolvedThemes[theme]["color.status.danger.border"]);
    expect(warning.hue - danger.hue).toBeGreaterThan(15);
    // A pale colour shows no hue in a dot of 8 px: that was the fault.
    expect(Math.min(warning.saturation, danger.saturation)).toBeGreaterThan(0.5);
  });

  it("has no fill and no border, with text.primary text (§13.3)", () => {
    const base = rule(status, ".vps-status-label");
    expect(base.get("color")).toBe("var(--color-text-primary)");
    expect(base.has("background")).toBe(false);
    expect(base.has("border")).toBe(false);
    expect(status).not.toMatch(/--color-status-\w+-bg/);
  });
});

describe("PLT-61 date chip tone", () => {
  const today = day("2026-12-09");

  it("is overdue the day before today (yesterday)", () => {
    expect(dateChipTone(day("2026-12-08"), today)).toBe("overdue");
  });

  it("is soon today", () => {
    expect(dateChipTone(day("2026-12-09"), today)).toBe("soon");
  });

  it("is soon up to the threshold, and default one day past it", () => {
    expect(dateChipSoonDays).toBe(3);
    expect(dateChipTone(day("2026-12-12"), today)).toBe("soon");
    expect(dateChipTone(day("2026-12-13"), today)).toBe("default");
  });

  it("is default for a date well ahead", () => {
    expect(dateChipTone(day("2027-03-01"), today)).toBe("default");
  });

  it("is overdue far in the past", () => {
    expect(dateChipTone(day("2025-01-01"), today)).toBe("overdue");
  });

  it("counts whole days across month and year ends and leap days", () => {
    expect(dateChipTone(day("2027-01-01"), day("2026-12-31"))).toBe("soon");
    expect(dateChipTone(day("2026-12-31"), day("2027-01-01"))).toBe("overdue");
    expect(dateChipTone(day("2028-03-01"), day("2028-02-27"))).toBe("soon");
    expect(dateChipTone(day("2028-03-02"), day("2028-02-27"))).toBe("default");
  });

  it("is not moved by daylight saving or the zone: dates are days", () => {
    expect(dateChipTone(day("2026-03-29"), day("2026-03-28"))).toBe("soon");
    expect(dateChipTone(day("2026-10-25"), day("2026-10-26"))).toBe("overdue");
  });

  it("lists the three tones", () => {
    expect([...dateChipTones]).toEqual(["default", "soon", "overdue"]);
  });

  it("gives no tone, and does not throw, for a value that is not a day", () => {
    const bad = ["12 Dec 2026", "2026-02-30", "2026-13-01", "2026-12-09T10:00:00Z"];
    for (const value of bad) {
      expect(parseBusinessDate(value)).toBeNull();
      expect(dateChipTone(value as BusinessDate, today)).toBe("default");
      expect(formatChipDate(value as BusinessDate, today)).toBe("No date");
    }
  });

  describe("default today", () => {
    afterEach(() => vi.useRealTimers());

    it("reads the current date on the user's calendar", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 9, 23, 30));
      expect(currentDate()).toBe("2026-12-09");
      expect(dateChipTone(day("2026-12-08"))).toBe("overdue");
      expect(dateChipTone(day("2026-12-09"))).toBe("soon");
      expect(dateChipTone(day("2026-12-13"))).toBe("default");
    });

    it("moves with the clock", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 9, 9));
      expect(dateChipTone(day("2026-12-09"))).toBe("soon");
      vi.setSystemTime(new Date(2026, 11, 10, 9));
      expect(dateChipTone(day("2026-12-09"))).toBe("overdue");
    });

    it("uses it when the chip is given no today", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 9, 12));
      // A provider that fixes the locale and leaves the clock alone.
      const chip = (
        <VultoProvider locale="en-GB">
          <DateChip date={day("2026-12-08")} />
        </VultoProvider>
      );
      expect(spoken(markup(chip))).toBe("Due 8 Dec, overdue");
    });
  });
});

describe("PLT-61 date chip format", () => {
  it("formats day and month with Intl, and the year only when it is not this year", () => {
    expect(formatChipDate(day("2026-12-12"), day("2026-12-09"))).toBe("12 Dec");
    expect(formatChipDate(day("2026-12-05"), day("2026-12-09"))).toBe("5 Dec");
    expect(formatChipDate(day("2027-01-15"), day("2026-12-09"))).toBe("15 Jan 2027");
    expect(formatChipDate(day("2025-06-01"), day("2026-12-09"))).toBe("1 Jun 2025");
  });

  it("formats the day, not an instant, so the zone never moves it", () => {
    const zone = process.env.TZ;
    for (const tz of ["Pacific/Kiritimati", "Pacific/Pago_Pago", "UTC"]) {
      process.env.TZ = tz;
      expect(formatChipDate(day("2026-12-12"), day("2026-12-09"))).toBe("12 Dec");
    }
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  it("takes a locale for the month name", () => {
    expect(formatChipDate(day("2026-12-12"), day("2026-12-09"), "en-US")).toBe("Dec 12");
    expect(formatChipDate(day("2026-12-12"), day("2026-12-09"), "de-DE")).toContain(
      "Dez",
    );
  });
});

describe("PLT-61 date chip markup", () => {
  const today = day("2026-12-09");
  const chip = (
    dateValue: string,
    extra: Partial<React.ComponentProps<typeof DateChip>> = {},
  ) => markup(provided(<DateChip date={day(dateValue)} {...extra} />, { today }));

  it.each([
    ["2026-12-05", "overdue", "Due 5 Dec, overdue"],
    ["2026-12-09", "soon", "Due 9 Dec, soon"],
    ["2026-12-12", "soon", "Due 12 Dec, soon"],
    ["2026-12-13", "default", "Due 13 Dec"],
    ["2027-02-01", "default", "Due 1 Feb 2027"],
  ])("%s is %s, named %s", (dateValue, tone, name) => {
    const html = chip(dateValue);
    expect(html).toContain(`data-tone="${tone}"`);
    expect(spoken(html)).toBe(name);
  });

  it("conveys overdue in the accessible name, not only the colour (§8, PLT-32)", () => {
    const html = chip("2026-12-05", { onPress: () => undefined });
    expect(html).toContain(
      '<span class="vps-date-chip__hidden">Due 5 Dec, overdue</span>',
    );
    expect(spoken(html)).toBe("Due 5 Dec, overdue");
    expect(html).not.toContain("aria-label");
  });

  it("carries the full date in a time element, and draws the chip aria-hidden", () => {
    const html = chip("2026-12-05");
    expect(html).toContain('<time dateTime="2026-12-05">5 Dec</time>');
    expect(html).toContain('<span class="vps-date-chip__visible" aria-hidden="true">');
  });

  it("builds the name as one string", () => {
    expect(dateChipName("12 Dec", "overdue")).toBe("Due 12 Dec, overdue");
    expect(dateChipName("12 Dec", "soon")).toBe("Due 12 Dec, soon");
    expect(dateChipName("12 Dec", "default")).toBe("Due 12 Dec");
  });

  it.each([
    ["2026-12-24", "default", "lucide-calendar"],
    ["2026-12-11", "soon", "lucide-alarm-clock"],
    ["2026-12-05", "overdue", "lucide-circle-alert"],
  ])(
    "%s is %s, with the glyph %s, and only that glyph (§8)",
    (dateValue, _tone, glyph) => {
      const html = chip(dateValue);
      expect(html).toContain(glyph);
      expect(html.match(/<svg/g)).toHaveLength(1);
      // The name does not change with the glyph.
      expect(html).not.toContain("aria-label");
    },
  );

  it("shows the glyph decorative, at size.icon.sm, from the registry", () => {
    const html = chip("2026-12-05");
    expect(html).toContain("lucide-circle-alert");
    expect(html).toContain('class="vps-date-chip__icon"');
    expect(html).toContain("width:var(--size-icon-sm)");
  });

  it("is static, with no button and no tab stop, unless it is given onPress", () => {
    const html = chip("2026-12-05");
    expect(html.startsWith("<span")).toBe(true);
    expect(html).not.toMatch(
      /<button|tabindex|data-interactive|data-react-aria-pressable/,
    );
  });

  it("ignores disabled when static, because there is nothing to disable", () => {
    expect(chip("2026-12-05", { isDisabled: true })).not.toContain("disabled");
  });

  it("is a React Aria button when given onPress", () => {
    const html = chip("2026-12-05", { onPress: () => undefined });
    expect(html.startsWith("<button")).toBe(true);
    expect(html).toContain('type="button"');
    expect(html).toContain("data-interactive");
    expect(html).toContain('tabindex="0"');
  });

  it("disables an interactive chip and marks it", () => {
    const html = chip("2026-12-05", { onPress: () => undefined, isDisabled: true });
    expect(html).toMatch(/\sdisabled=""/);
    expect(html).toContain('data-disabled="true"');
  });

  it("refuses a Date object and a missing date at compile time", () => {
    // @ts-expect-error PLT-61: a due date is a YYYY-MM-DD string, a day with no time
    const instant = <DateChip date={new Date()} />;
    // @ts-expect-error PLT-61: the date is required
    const missing = <DateChip />;
    expect([instant, missing]).toHaveLength(2);
  });
});

describe("PLT-61 date chip style", () => {
  it("is a quiet pill at size.control.sm (§14.1, §16, §22.2)", () => {
    const base = rule(date, ".vps-date-chip");
    expect(base.get("border-radius")).toBe("var(--radius-pill)");
    expect(base.get("block-size")).toBe("var(--size-control-sm)");
    expect(base.get("border")).toBe(
      "var(--border-width-default) solid var(--vps-date-border)",
    );
    expect(base.get("--vps-date-border")).toBe("var(--color-border-subtle)");
    expect(base.get("--vps-date-bg")).toBe("var(--color-bg-subtle)");
  });

  it("colours the text, glyph and border from the tone", () => {
    const base = rule(date, ".vps-date-chip");
    expect(base.get("--vps-date-text")).toBe("var(--color-text-secondary)");
    expect(base.get("--vps-date-icon")).toBe("var(--color-icon-muted)");
    for (const [tone, family] of [
      ["soon", "attention"],
      ["overdue", "warning"],
    ] as const) {
      const toned = rule(date, `.vps-date-chip[data-tone="${tone}"]`);
      expect(toned.get("--vps-date-text")).toBe(`var(--color-status-${family}-text)`);
      expect(toned.get("--vps-date-icon")).toBe(`var(--color-status-${family}-icon)`);
      expect(toned.get("--vps-date-border")).toBe(`var(--color-status-${family}-border)`);
    }
  });

  it("uses the warning status for overdue, as PLT-32 says", () => {
    expect(rule(date, '.vps-date-chip[data-tone="overdue"]').get("--vps-date-text")).toBe(
      "var(--color-status-warning-text)",
    );
  });

  it("has hover, pressed, focus-visible and disabled only when interactive", () => {
    for (const state of [
      "data-hovered",
      "data-pressed",
      "data-focus-visible",
      "data-disabled",
    ]) {
      expect(() =>
        rule(date, `.vps-date-chip[data-interactive][${state}]`),
      ).not.toThrow();
    }
    expect(
      rule(date, ".vps-date-chip[data-interactive][data-hovered]").get("--vps-date-bg"),
    ).toBe("var(--color-bg-hover)");
    expect(
      rule(date, ".vps-date-chip[data-interactive][data-pressed]").get("--vps-date-bg"),
    ).toBe("var(--color-bg-pressed)");
    const focus = rule(date, ".vps-date-chip[data-interactive][data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(date).not.toMatch(/\.vps-date-chip\[data-hovered\]/);
  });

  it("steps the text to text.primary while pressed, where attention text is just under 4.5:1", () => {
    expect(
      rule(date, ".vps-date-chip[data-interactive][data-pressed]").get("--vps-date-text"),
    ).toBe("var(--color-text-primary)");
  });

  it("hides the words for assistive technology without taking space", () => {
    const hidden = rule(date, ".vps-date-chip__hidden");
    expect(hidden.get("position")).toBe("absolute");
    expect(hidden.get("clip")).toBe("rect(0 0 0 0)");
    expect(hidden.get("overflow")).toBe("hidden");
    expect(rule(date, ".vps-date-chip").get("position")).toBe("relative");
  });
});
