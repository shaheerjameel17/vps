// Shared calendar, BusinessDate conversion, and holiday helpers for DatePicker and
// DateRangePicker (Linear ENG-006 §6, §8, §19.4, §19.7; DOM-006; ADR-013; PLT-99).
import {
  isSameDay,
  isSameMonth,
  isToday,
  parseDate,
  type CalendarDate,
} from "@internationalized/date";
import { useContext, useRef, type ReactNode } from "react";
import { useCalendarCell } from "react-aria/useCalendar";
import { useFocusRing } from "react-aria/useFocusRing";
import { useHover } from "react-aria/useHover";
import { useLocalizedStringFormatter } from "react-aria/useLocalizedStringFormatter";
import { mergeProps } from "react-aria/mergeProps";
import {
  Button as AriaButton,
  Calendar,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarStateContext,
  DateInput,
  DateSegment,
  RangeCalendarStateContext,
} from "react-aria-components";
import { ChevronLeft, ChevronRight, Icon } from "../icons";
import type { BusinessDate, Key, Placement } from "../types";
import { parseBusinessDate, warnInvalidDate } from "./businessDate";
import { useCoverableOpenState } from "./modalLayer";
import { Popover, popoverOffset } from "./Popover";
import { useHolidays, useToday } from "./VultoProvider";

/** Weeks start on Monday, whatever the locale (ENG-006 §7). */
export const firstDayOfWeek = "mon";

export type DatePickerSize = "sm" | "md";

/** A holiday on the calendar with an optional accessible label (e.g. "Bank holiday"). */
export interface DateHoliday {
  date: BusinessDate;
  label?: string;
}

/** An inclusive range of two calendar dates, start through end. */
export interface DateRange {
  start: BusinessDate;
  end: BusinessDate;
}

/** A quick-pick range option shown inside DateRangePicker. */
export interface DateRangePreset {
  id: Key;
  label: string;
  range: DateRange;
}

/**
 * Converts a `BusinessDate` to a `CalendarDate`, returning `null` for empty or invalid
 * input without throwing (ENG-006 §19.7).
 */
export function toCalendarDate(
  value: BusinessDate | null | undefined,
): CalendarDate | null {
  if (value === null || value === undefined) return null;
  const valid = parseBusinessDate(value);
  if (valid === null) {
    warnInvalidDate("date", value);
    return null;
  }
  try {
    return parseDate(valid);
  } catch {
    warnInvalidDate("date", value);
    return null;
  }
}

/** Formats a React Aria date value back into a branded `BusinessDate`. */
export function fromCalendarDate(
  date: { toString(): string } | null | undefined,
): BusinessDate | null {
  if (!date) return null;
  const text = date.toString().slice(0, 10);
  return parseBusinessDate(text);
}

/** A year still being typed: 2, 20 and 202 are whole years to a calendar, but not here. */
export const isYearPartial = (date: CalendarDate) => date.year < 1000;

/**
 * Orders a `{ start, end }` range so `start <= end`, returning `null` if either date is
 * invalid.
 */
export function orderDateRange(range: DateRange | null | undefined): DateRange | null {
  if (!range) return null;
  const start = toCalendarDate(range.start);
  const end = toCalendarDate(range.end);
  if (!start || !end) return null;
  const startText = fromCalendarDate(start);
  const endText = fromCalendarDate(end);
  if (!startText || !endText) return null;
  if (start.compare(end) <= 0) {
    return {
      start: startText,
      end: endText,
    };
  }
  return {
    start: endText,
    end: startText,
  };
}

/** Normalizes holiday entries into a `YYYY-MM-DD -> label` lookup map without throwing. */
export function buildHolidayMap(
  holidays?: readonly (BusinessDate | DateHoliday)[],
): Map<string, string> {
  const map = new Map<string, string>();
  if (!holidays) return map;
  for (const entry of holidays) {
    if (typeof entry === "string") {
      const valid = parseBusinessDate(entry);
      if (valid) map.set(valid, "Holiday");
      else warnInvalidDate("date", entry);
    } else if (entry && typeof entry === "object") {
      const valid = parseBusinessDate(entry.date);
      if (valid) {
        const label =
          typeof entry.label === "string" && entry.label.trim()
            ? entry.label.trim()
            : "Holiday";
        map.set(valid, label);
      } else {
        warnInvalidDate("date", entry.date);
      }
    }
  }
  return map;
}

/** Resolves a string placeholder into a `CalendarDate` when it is a `YYYY-MM-DD` day. */
export function resolvePlaceholderValue(
  placeholder: string | undefined,
  fallbackToday: BusinessDate,
): CalendarDate {
  if (placeholder) {
    const parsed = parseBusinessDate(placeholder);
    if (parsed) {
      const cal = toCalendarDate(parsed);
      if (cal) return cal;
    }
  }
  return toCalendarDate(fallbackToday) ?? parseDate("2026-01-01");
}

/** Segmented date input used by both DatePicker and DateRangePicker. */
export function SegmentedDateInput({ slot }: { slot?: "start" | "end" }) {
  return (
    <DateInput slot={slot} className="vps-date-picker__segments">
      {(segment) => (
        <DateSegment segment={segment} className="vps-date-picker__segment" />
      )}
    </DateInput>
  );
}

const CALENDAR_STRINGS = {
  "en-US": {
    today: "today",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    presets: "Date range presets",
    yearDigits: "Enter a year with four digits.",
    holiday: "holiday",
    holidayTitle: "Holiday",
    nonWorkingDay: "non-working day",
    unavailable: "unavailable",
  },
  "de-DE": {
    today: "heute",
    previousMonth: "Vorheriger Monat",
    nextMonth: "Nächster Monat",
    presets: "Zeiträume",
    yearDigits: "Geben Sie ein Jahr mit vier Ziffern ein.",
    holiday: "Feiertag",
    holidayTitle: "Feiertag",
    nonWorkingDay: "arbeitsfreier Tag",
    unavailable: "nicht verfügbar",
  },
  ar: {
    today: "اليوم",
    previousMonth: "الشهر السابق",
    nextMonth: "الشهر التالي",
    presets: "نطاقات التواريخ",
    yearDigits: "أدخل سنة من أربعة أرقام.",
    holiday: "عطلة",
    holidayTitle: "عطلة",
    nonWorkingDay: "يوم غير عمل",
    unavailable: "غير متاح",
  },
} as const;

/** The calendar's own words in the reader's language. */
export const useCalendarStrings = () =>
  useLocalizedStringFormatter(CALENDAR_STRINGS, "@vps/ui/calendar");

type AnyCalendarState = NonNullable<
  | React.ContextType<typeof CalendarStateContext>
  | React.ContextType<typeof RangeCalendarStateContext>
>;

/** Computes the localized aria-label suffix list for a calendar day cell. */
function buildCalendarCellLabel(
  baseLabel: string,
  {
    isVultoToday,
    isSystemToday,
    holidayLabel,
    isNonWorking,
    isUnavailable,
  }: {
    isVultoToday: boolean;
    isSystemToday: boolean;
    holidayLabel?: string;
    isNonWorking: boolean;
    isUnavailable: boolean;
  },
  strings: ReturnType<
    typeof useLocalizedStringFormatter<keyof (typeof CALENDAR_STRINGS)["en-US"]>
  >,
): string {
  const parts: string[] = [];
  if (isVultoToday && !isSystemToday) {
    parts.push(strings.format("today"));
  }
  if (holidayLabel) {
    const holidayWord = strings.format("holiday");
    const normalized = holidayLabel.toLowerCase();
    const isDefaultHoliday =
      normalized === "holiday" || normalized === holidayWord.toLowerCase();
    if (isDefaultHoliday) {
      parts.push(holidayWord);
    } else {
      parts.push(holidayLabel);
      if (!normalized.includes(holidayWord.toLowerCase())) {
        parts.push(holidayWord);
      }
    }
  } else if (isNonWorking) {
    parts.push(strings.format("nonWorkingDay"));
  }
  if (isUnavailable) {
    parts.push(strings.format("unavailable"));
  }
  return parts.length > 0 ? `${baseLabel}, ${parts.join(", ")}` : baseLabel;
}

function CalendarDayCellInner({
  state,
  date,
  holidayLabel,
  isNonWorking,
  isVultoToday,
}: {
  state: AnyCalendarState;
  date: CalendarDate;
  holidayLabel?: string;
  isNonWorking: boolean;
  isVultoToday: boolean;
}) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const strings = useCalendarStrings();

  const isOutsideMonth =
    state.visibleDuration.days || state.visibleDuration.weeks
      ? false
      : !isSameMonth(state.visibleRange.start, date);
  const isSystemToday = isToday(date, state.timeZone);

  const { cellProps, buttonProps, ...states } = useCalendarCell(
    { date, isOutsideMonth },
    state,
    buttonRef,
  );
  const { hoverProps, isHovered } = useHover({
    isDisabled: states.isDisabled || states.isUnavailable,
  });
  const { focusProps, isFocusVisible: focusRingVisible } = useFocusRing();
  const isFocusVisible = focusRingVisible && states.isFocused;

  let isSelectionStart = false;
  let isSelectionEnd = false;
  if ("highlightedRange" in state && state.highlightedRange) {
    isSelectionStart = isSameDay(date, state.highlightedRange.start);
    isSelectionEnd = isSameDay(date, state.highlightedRange.end);
  }

  const holidayTitle =
    holidayLabel && holidayLabel.toLowerCase() === "holiday"
      ? strings.format("holidayTitle")
      : holidayLabel;
  const cueLabel =
    holidayTitle ?? (isNonWorking ? strings.format("nonWorkingDay") : undefined);

  const baseLabel =
    typeof buttonProps["aria-label"] === "string" ? buttonProps["aria-label"] : "";
  const ariaLabel = baseLabel
    ? buildCalendarCellLabel(
        baseLabel,
        {
          isVultoToday,
          isSystemToday,
          holidayLabel,
          isNonWorking,
          isUnavailable: states.isUnavailable,
        },
        strings,
      )
    : undefined;

  return (
    <td {...cellProps}>
      <div
        {...mergeProps(buttonProps, focusProps, hoverProps)}
        ref={buttonRef}
        className="vps-calendar__cell"
        aria-label={ariaLabel}
        data-focused={states.isFocused || undefined}
        data-hovered={isHovered || undefined}
        data-pressed={states.isPressed || undefined}
        data-unavailable={states.isUnavailable || undefined}
        data-disabled={states.isDisabled || undefined}
        data-focus-visible={isFocusVisible || undefined}
        data-outside-visible-range={states.isOutsideVisibleRange || undefined}
        data-outside-month={isOutsideMonth || undefined}
        data-selected={states.isSelected || undefined}
        data-selection-start={isSelectionStart || undefined}
        data-selection-end={isSelectionEnd || undefined}
        data-invalid={states.isInvalid || undefined}
        data-today={isSystemToday || undefined}
        data-holiday={holidayLabel ? "" : undefined}
        data-non-working={!holidayLabel && isNonWorking ? "" : undefined}
        data-vulto-today={isVultoToday ? "" : undefined}
      >
        <span className="vps-calendar__day" title={cueLabel}>
          {states.formattedDate}
        </span>
        {cueLabel ? (
          <span
            className="vps-calendar__cue"
            data-kind={holidayLabel ? "holiday" : "non-working"}
            aria-hidden="true"
          />
        ) : null}
      </div>
    </td>
  );
}

/** Calendar cell using React Aria's `useCalendarCell` with localized holiday, non-working, today, and unavailable labels (B-06). */
function CalendarDayCell(props: {
  date: CalendarDate;
  holidayLabel?: string;
  isNonWorking: boolean;
  isVultoToday: boolean;
}) {
  const calendarState = useContext(CalendarStateContext);
  const rangeCalendarState = useContext(RangeCalendarStateContext);
  const state = calendarState ?? rangeCalendarState;
  if (!state) return null;
  return <CalendarDayCellInner state={state} {...props} />;
}

/** Shared calendar header + Monday-first grid with holiday, non-working, and today cues. */
export function CalendarGridView({
  holidays,
  isNonWorkingDay,
}: {
  holidays?: readonly (BusinessDate | DateHoliday)[];
  isNonWorkingDay?: (date: BusinessDate) => boolean;
}) {
  const providerToday = useToday();
  const appHolidays = useHolidays();
  const holidayMap = buildHolidayMap(holidays ?? appHolidays);
  const strings = useCalendarStrings();

  return (
    <>
      <header className="vps-calendar__header">
        <AriaButton
          slot="previous"
          className="vps-calendar__nav"
          aria-label={strings.format("previousMonth")}
        >
          <Icon icon={ChevronLeft} size="md" color="inherit" />
        </AriaButton>
        <CalendarHeading className="vps-calendar__heading" />
        <AriaButton
          slot="next"
          className="vps-calendar__nav"
          aria-label={strings.format("nextMonth")}
        >
          <Icon icon={ChevronRight} size="md" color="inherit" />
        </AriaButton>
      </header>
      <CalendarGrid weekdayStyle="short" className="vps-calendar__grid">
        <CalendarGridHeader className="vps-calendar__weekdays">
          {(day) => (
            <CalendarHeaderCell className="vps-calendar__weekday">
              {day}
            </CalendarHeaderCell>
          )}
        </CalendarGridHeader>
        <CalendarGridBody className="vps-calendar__body">
          {(date) => {
            const iso = date.toString() as BusinessDate;
            const holidayLabel = holidayMap.get(iso);
            const nonWorking = isNonWorkingDay?.(iso) ?? false;
            const isToday = iso === providerToday;

            return (
              <CalendarDayCell
                date={date}
                holidayLabel={holidayLabel}
                isNonWorking={nonWorking}
                isVultoToday={isToday}
              />
            );
          }}
        </CalendarGridBody>
      </CalendarGrid>
    </>
  );
}

/** The calendar on its own, for one day: focus starts on the chosen day, or on today. */
export function CalendarPanel({
  value,
  onChange,
  minValue,
  maxValue,
  isDateUnavailable,
  holidays,
  isNonWorkingDay,
}: {
  value: BusinessDate | null;
  onChange: (date: BusinessDate | null) => void;
  minValue?: BusinessDate;
  maxValue?: BusinessDate;
  isDateUnavailable?: (date: BusinessDate) => boolean;
  holidays?: readonly (BusinessDate | DateHoliday)[];
  isNonWorkingDay?: (date: BusinessDate) => boolean;
}) {
  const chosen = toCalendarDate(value);
  const today = toCalendarDate(useToday());
  return (
    <Calendar
      className="vps-calendar"
      firstDayOfWeek={firstDayOfWeek}
      value={chosen}
      defaultFocusedValue={chosen ?? today}
      onChange={(next) => onChange(fromCalendarDate(next))}
      minValue={toCalendarDate(minValue)}
      maxValue={toCalendarDate(maxValue)}
      isDateUnavailable={
        isDateUnavailable &&
        ((date) => isDateUnavailable(date.toString() as BusinessDate))
      }
      // eslint-disable-next-line jsx-a11y/no-autofocus -- it is in a popover that was just opened
      autoFocus
    >
      <CalendarGridView holidays={holidays} isNonWorkingDay={isNonWorkingDay} />
    </Calendar>
  );
}

/** Shared hook for DatePicker and DateRangePicker open state, bounds, placeholder, and unavailable check. */
export function useDatePickerBase({
  minValue,
  maxValue,
  placeholder,
  isDateUnavailable,
  isOpen,
  defaultOpen,
  onOpenChange,
}: {
  minValue?: BusinessDate;
  maxValue?: BusinessDate;
  placeholder?: string;
  isDateUnavailable?: (date: BusinessDate) => boolean;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}) {
  const providerToday = useToday();
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  const minCal = toCalendarDate(minValue);
  const maxCal = toCalendarDate(maxValue);
  const placeholderValue = resolvePlaceholderValue(placeholder, providerToday);
  const unavailable = isDateUnavailable
    ? (date: { toString(): string }) => isDateUnavailable(date.toString() as BusinessDate)
    : undefined;
  return {
    open,
    setOpen,
    minCal,
    maxCal,
    placeholderValue,
    isDateUnavailable: unavailable,
  };
}

/** Shared popover wrapper for DatePicker and DateRangePicker. */
export function DatePickerPopover({
  placement = "bottom start",
  children,
}: {
  placement?: Placement;
  children: ReactNode;
}) {
  return (
    <Popover
      placement={placement}
      offset={popoverOffset}
      className="vps-date-picker__popover"
    >
      {children}
    </Popover>
  );
}
