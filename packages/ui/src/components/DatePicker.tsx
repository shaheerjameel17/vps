// DatePicker (Linear ENG-006 §6, §8, §14.1, §14.3, §19.4, §19.7; DOM-006; ADR-013;
// PLT-99). A segmented date input paired with a Monday-first calendar popover using
// BusinessDate (YYYY-MM-DD) values. Never throws on invalid input. As in DateRangePicker, a
// date is a draft until all of it is typed (PLT-167).
import type { CalendarDate } from "@internationalized/date";
import { useMemo, useRef, useState } from "react";
import {
  Button as AriaButton,
  Calendar,
  DatePicker as AriaDatePicker,
  Dialog,
} from "react-aria-components";
import { Calendar as CalendarIcon, Icon } from "../icons";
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
  SegmentedDateInput,
  toCalendarDate,
  useDatePickerBase,
  type DateHoliday,
  type DatePickerSize,
  firstDayOfWeek,
  useCalendarStrings,
} from "./datePickerShared";
import { type FieldTextProps } from "./Field";
import { FieldBox } from "./internal/FieldBox";
import { FieldShell } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";

export type { DateHoliday, DatePickerSize } from "./datePickerShared";

export interface DatePickerProps extends FieldTextProps {
  /** Controlled date as `YYYY-MM-DD`, or `null` when empty. */
  value?: BusinessDate | null;
  /** Uncontrolled initial date as `YYYY-MM-DD`, or `null` when empty. */
  defaultValue?: BusinessDate | null;
  /**
   * Called when a date is chosen or typed in full; and with `null` when the field is left with
   * a part of it missing. Never called for a half-typed year.
   */
  onChange?: (value: BusinessDate | null) => void;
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
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  validate?: (value: BusinessDate | null) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  placement?: Placement;
  name?: string;
  id?: string;
  autoFocus?: boolean;
  /** Accessible label for the calendar trigger button. Defaults to `"Choose date"`. */
  triggerLabel?: string;
}

/** Single business-date picker (`YYYY-MM-DD`) with a Monday-first calendar popover. */
export function DatePicker({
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
  validate,
  isOpen,
  defaultOpen,
  onOpenChange,
  placement = "bottom start",
  triggerLabel = "Choose date",
  ...behaviour
}: DatePickerProps) {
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

  const [currentDate, commitDate] = useControlledState<BusinessDate | null>(
    value,
    () => defaultValue ?? null,
    onChange,
  );

  // What is typed and not reported yet. It goes when the date is reported or changed outside.
  const [draft, setDraft] = useState<{ date: CalendarDate | null } | null>(null);
  const [draftKey, setDraftKey] = useState(currentDate);
  if (draftKey !== currentDate) {
    setDraftKey(currentDate);
    setDraft(null);
  }
  // The same object while the date is the same: a new one would clear a half-typed segment.
  const calendarDate = useMemo(() => toCalendarDate(currentDate), [currentDate]);

  const box = useRef<HTMLDivElement>(null);
  const handleChange = (next: CalendarDate | null) => {
    // Without focus nobody is typing: the form is reset.
    const isTyping = box.current?.contains(document.activeElement);
    if (next ? isYearPartial(next) : isTyping) {
      setDraft({ date: next });
      return;
    }
    const date = fromCalendarDate(next);
    const isCurrent = date === currentDate;
    // The same date chosen again is a new object, which fills in the parts that were cleared.
    setDraft(isCurrent ? { date: next } : null);
    if (!isCurrent) commitDate(date);
  };

  const strings = useCalendarStrings();
  return (
    <AriaDatePicker
      {...behaviour}
      className="vps-field vps-date-picker"
      data-kind="date-picker"
      data-size={size}
      firstDayOfWeek={firstDayOfWeek}
      value={draft ? draft.date : calendarDate}
      onChange={handleChange}
      onBlur={() => {
        // React Aria does not report a date that loses only one of its parts.
        const isIncomplete = box.current?.querySelector("[data-placeholder]");
        if (isIncomplete && calendarDate) commitDate(null);
      }}
      minValue={minCal ?? undefined}
      maxValue={maxCal ?? undefined}
      placeholderValue={placeholderValue}
      isDateUnavailable={unavailable}
      validate={(next) =>
        next && isYearPartial(next)
          ? strings.format("yearDigits")
          : validate?.(fromCalendarDate(next))
      }
      isOpen={open}
      onOpenChange={setOpen}
    >
      <FieldShell label={label} description={description} errorMessage={errorMessage}>
        <FieldBox
          as="group"
          ref={box}
          className="vps-control vps-date-picker__box"
          data-size={size}
        >
          <SegmentedDateInput />
          <AriaButton className="vps-date-picker__trigger" aria-label={triggerLabel}>
            <Icon icon={CalendarIcon} size="md" color="inherit" />
          </AriaButton>
        </FieldBox>
      </FieldShell>
      <DatePickerPopover placement={placement}>
        <Dialog className="vps-date-picker__dialog">
          <Calendar className="vps-calendar" firstDayOfWeek={firstDayOfWeek}>
            <CalendarGridView holidays={holidays} isNonWorkingDay={isNonWorkingDay} />
          </Calendar>
        </Dialog>
      </DatePickerPopover>
    </AriaDatePicker>
  );
}
