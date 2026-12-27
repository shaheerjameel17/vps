// DateRangePicker (Linear ENG-006 §6, §8, §14.1, §14.3, §19.4, §19.7; DOM-006; ADR-013;
// PLT-99). A segmented start/end date range input paired with a Monday-first RangeCalendar
// popover and optional presets. Uses BusinessDate ({ start, end }) values; never throws.
// Typing reports a change for every digit, so a range is a draft until both of its dates are
// whole and in order. Dates are never swapped: an end before the start is an error (PLT-148).
import type { CalendarDate } from "@internationalized/date";
import { useMemo, useState } from "react";
import {
  Button as AriaButton,
  DateRangePicker as AriaDateRangePicker,
  Dialog,
  RangeCalendar,
} from "react-aria-components";
import { CalendarRange, Check, Icon } from "../icons";
import type {
  BusinessDate,
  Placement,
  ValidationBehavior,
  ValidationResult,
} from "../types";
import {
  CalendarGridView,
  DatePickerPopover,
  fromCalendarDate,
  isYearPartial,
  orderDateRange,
  SegmentedDateInput,
  toCalendarDate,
  useDatePickerBase,
  type DateHoliday,
  type DatePickerSize,
  type DateRange,
  type DateRangePreset,
  firstDayOfWeek,
  useCalendarStrings,
} from "./datePickerShared";
import { type FieldTextProps } from "./Field";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";

export type { DateRange, DateRangePreset } from "./datePickerShared";

export interface DateRangePickerProps extends FieldTextProps {
  /** Controlled date range `{ start, end }` as `YYYY-MM-DD`, or `null` when empty. */
  value?: DateRange | null;
  /** Uncontrolled initial date range `{ start, end }`, or `null` when empty. */
  defaultValue?: DateRange | null;
  /**
   * Called when both dates are complete and in order, or a preset is chosen; and with `null`
   * when the field is left with a date missing. Never called for a half-typed range.
   */
  onChange?: (value: DateRange | null) => void;
  /** Earliest selectable date (`YYYY-MM-DD`). */
  minValue?: BusinessDate;
  /** Latest selectable date (`YYYY-MM-DD`). */
  maxValue?: BusinessDate;
  /**
   * Placeholder date (`YYYY-MM-DD`) that seeds segment entry and the initial calendar
   * month when empty. Non-date strings are ignored safely.
   */
  placeholder?: string;
  /** Field height density variant (`"sm"` or `"md"`). Defaults to `"md"`. */
  size?: DatePickerSize;
  /** Holidays marked on the calendar with a non-colour cue and accessible description. */
  holidays?: readonly (BusinessDate | DateHoliday)[];
  /** Marks non-working days (e.g. weekends or off-pattern days) with a non-colour cue. */
  isNonWorkingDay?: (date: BusinessDate) => boolean;
  /** Disables specific dates from selection. */
  isDateUnavailable?: (date: BusinessDate) => boolean;
  /** Optional quick-pick range presets shown beside the calendar. */
  presets?: readonly DateRangePreset[];
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  validate?: (value: DateRange | null) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  placement?: Placement;
  startName?: string;
  endName?: string;
  id?: string;
  autoFocus?: boolean;
  /** Accessible label for the calendar trigger button. Defaults to `"Choose date range"`. */
  triggerLabel?: string;
}

type CalendarRangeValue = { start: CalendarDate; end: CalendarDate };

function toCalendarRange(range: DateRange | null | undefined): CalendarRangeValue | null {
  if (!range) return null;
  const start = toCalendarDate(range.start);
  const end = toCalendarDate(range.end);
  if (!start || !end) return null;
  return { start, end };
}

const isPartial = ({ start, end }: CalendarRangeValue) =>
  isYearPartial(start) || isYearPartial(end);

const isReversed = ({ start, end }: CalendarRangeValue) => start.compare(end) > 0;

const rangeKey = (range: DateRange | null) =>
  range ? `${range.start}/${range.end}` : "";

/** Business-date range picker (`{ start, end }`) with a calendar popover and optional presets. */
export function DateRangePicker({
  label,
  description,
  errorMessage,
  value,
  defaultValue,
  onChange,
  minValue,
  maxValue,
  placeholder,
  size = "md",
  holidays,
  isNonWorkingDay,
  isDateUnavailable,
  presets,
  validate,
  isOpen,
  defaultOpen,
  onOpenChange,
  placement = "bottom start",
  triggerLabel = "Choose date range",
  ...behaviour
}: DateRangePickerProps) {
  const {
    open,
    setOpen,
    minCal,
    maxCal,
    placeholderValue,
    isDateUnavailable: unavailable,
  } = useDatePickerBase({
    minValue,
    maxValue,
    placeholder,
    isDateUnavailable,
    isOpen,
    defaultOpen,
    onOpenChange,
  });

  const [currentRange, commitRange] = useControlledState<DateRange | null>(
    value,
    () => defaultValue ?? null,
    onChange,
  );
  const currentKey = rangeKey(currentRange);

  // What is typed and not reported yet. It goes when the range is reported or changed outside.
  const [draft, setDraft] = useState<{ range: CalendarRangeValue | null } | null>(null);
  const [draftKey, setDraftKey] = useState(currentKey);
  if (draftKey !== currentKey) {
    setDraftKey(currentKey);
    setDraft(null);
  }
  // The same object while the range is the same: a new one would clear a half-typed segment.
  const calendarRange = useMemo(() => {
    const [start, end] = currentKey.split("/");
    return toCalendarRange(start && end ? ({ start, end } as DateRange) : null);
  }, [currentKey]);

  const handleChange = (next: CalendarRangeValue | null) => {
    if (!next || isPartial(next) || isReversed(next)) {
      setDraft({ range: next });
      return;
    }
    const start = fromCalendarDate(next.start);
    const end = fromCalendarDate(next.end);
    if (!start || !end) return;
    const isCurrent = rangeKey({ start, end }) === currentKey;
    // The same range chosen again is a new object, which fills in the parts that were cleared.
    setDraft(isCurrent ? { range: next } : null);
    if (!isCurrent) commitRange({ start, end });
  };

  const strings = useCalendarStrings();
  return (
    <AriaDateRangePicker
      {...behaviour}
      className="vps-field vps-date-picker vps-date-range-picker"
      data-kind="date-range-picker"
      data-size={size}
      firstDayOfWeek={firstDayOfWeek}
      value={draft ? draft.range : calendarRange}
      onChange={handleChange}
      onBlur={() => {
        if (draft && !draft.range && currentRange) commitRange(null);
      }}
      minValue={minCal ?? undefined}
      maxValue={maxCal ?? undefined}
      placeholderValue={placeholderValue}
      isDateUnavailable={unavailable}
      validate={(next) => {
        if (next && isPartial(next)) return strings.format("yearDigits");
        // React Aria has its own words, in the user's language, for an end before the start.
        if (next && isReversed(next)) return undefined;
        const start = fromCalendarDate(next?.start);
        const end = fromCalendarDate(next?.end);
        return validate?.(start && end ? { start, end } : null);
      }}
      isOpen={open}
      onOpenChange={setOpen}
    >
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <FieldBox
          as="group"
          className="vps-control vps-date-picker__box"
          data-size={size}
        >
          <div className="vps-date-range-picker__inputs">
            <SegmentedDateInput slot="start" />
            <span className="vps-date-range-picker__separator" aria-hidden="true">
              –
            </span>
            <SegmentedDateInput slot="end" />
          </div>
          <AriaButton className="vps-date-picker__trigger" aria-label={triggerLabel}>
            <Icon icon={CalendarRange} size="md" color="inherit" />
          </AriaButton>
        </FieldBox>
      </FieldShell>
      <DatePickerPopover placement={placement}>
        <Dialog className="vps-date-picker__dialog vps-date-range-picker__dialog">
          <div className="vps-date-range-picker__body">
            {presets && presets.length > 0 ? (
              <div
                className="vps-date-range-picker__presets"
                role="group"
                aria-label={strings.format("presets")}
              >
                {presets.map((preset) => {
                  const ordered = orderDateRange(preset.range);
                  const startCal = ordered ? toCalendarDate(ordered.start) : null;
                  const endCal = ordered ? toCalendarDate(ordered.end) : null;
                  const isOutOfRange =
                    !ordered ||
                    !startCal ||
                    !endCal ||
                    (minCal !== null && startCal.compare(minCal) < 0) ||
                    (maxCal !== null && endCal.compare(maxCal) > 0);
                  const isActive =
                    ordered !== null &&
                    currentRange !== null &&
                    currentRange.start === ordered.start &&
                    currentRange.end === ordered.end;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className="vps-date-range-picker__preset"
                      aria-pressed={isActive}
                      aria-disabled={isOutOfRange || undefined}
                      data-selected={isActive || undefined}
                      data-disabled={isOutOfRange || undefined}
                      onClick={() => {
                        if (isOutOfRange || !ordered) return;
                        commitRange(ordered);
                        setOpen(false);
                      }}
                    >
                      <span>{preset.label}</span>
                      {isActive ? (
                        <Icon icon={Check} size="sm" color="inherit" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <RangeCalendar className="vps-calendar" firstDayOfWeek={firstDayOfWeek}>
              <CalendarGridView holidays={holidays} isNonWorkingDay={isNonWorkingDay} />
            </RangeCalendar>
          </div>
        </Dialog>
      </DatePickerPopover>
    </AriaDateRangePicker>
  );
}
