// DateRangePicker (Linear ENG-006 §6, §8, §14.1, §14.3, §19.4, §19.7; DOM-006; ADR-013;
// PLT-99). A segmented start/end date range input paired with a Monday-first RangeCalendar
// popover and optional presets. Uses BusinessDate ({ start, end }) values; never throws.
import { useState } from "react";
import {
  Button as AriaButton,
  DateRangePicker as AriaDateRangePicker,
  Dialog,
  Group,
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
  orderDateRange,
  resolvePlaceholderValue,
  SegmentedDateInput,
  toCalendarDate,
  type DateHoliday,
  type DatePickerSize,
  type DateRange,
  type DateRangePreset,
} from "./datePickerShared";
import { Description, FieldError, Label, type FieldTextProps } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import { useToday } from "./VultoProvider";

export type { DateRange, DateRangePreset } from "./datePickerShared";

export interface DateRangePickerProps extends FieldTextProps {
  /** Controlled date range `{ start, end }` as `YYYY-MM-DD`, or `null` when empty. */
  value?: DateRange | null;
  /** Uncontrolled initial date range `{ start, end }`, or `null` when empty. */
  defaultValue?: DateRange | null;
  /** Called when a complete range is selected or a preset is chosen. */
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

function toCalendarRange(range: DateRange | null | undefined) {
  if (!range) return null;
  const start = toCalendarDate(range.start);
  const end = toCalendarDate(range.end);
  if (!start || !end) return null;
  return { start, end };
}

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
  const providerToday = useToday();
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);

  const isControlled = value !== undefined;
  const [internalRange, setInternalRange] = useState<DateRange | null>(
    () => defaultValue ?? null,
  );
  const currentRange = isControlled ? value : internalRange;

  const minCal = toCalendarDate(minValue);
  const maxCal = toCalendarDate(maxValue);

  const commitRange = (next: DateRange | null) => {
    if (!isControlled) setInternalRange(next);
    onChange?.(next);
  };

  return (
    <AriaDateRangePicker
      {...behaviour}
      className="vps-field vps-date-picker vps-date-range-picker"
      data-kind="date-range-picker"
      data-size={size}
      firstDayOfWeek="mon"
      value={toCalendarRange(currentRange)}
      onChange={(next) => {
        if (!next) {
          commitRange(null);
          return;
        }
        const start = fromCalendarDate(next.start);
        const end = fromCalendarDate(next.end);
        if (start && end) {
          commitRange(orderDateRange({ start, end }));
        }
      }}
      minValue={toCalendarDate(minValue) ?? undefined}
      maxValue={toCalendarDate(maxValue) ?? undefined}
      placeholderValue={resolvePlaceholderValue(placeholder, providerToday)}
      isDateUnavailable={
        isDateUnavailable
          ? (date) => isDateUnavailable(date.toString() as BusinessDate)
          : undefined
      }
      validate={
        validate
          ? (next) => {
              if (!next) return validate(null);
              const start = fromCalendarDate(next.start);
              const end = fromCalendarDate(next.end);
              return validate(start && end ? { start, end } : null);
            }
          : undefined
      }
      isOpen={open}
      onOpenChange={setOpen}
    >
      <Label>{label}</Label>
      <Group className="vps-control vps-date-picker__box" data-size={size}>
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
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <DatePickerPopover placement={placement}>
        <Dialog className="vps-date-picker__dialog vps-date-range-picker__dialog">
          <div className="vps-date-range-picker__body">
            {presets && presets.length > 0 ? (
              <div
                className="vps-date-range-picker__presets"
                role="group"
                aria-label="Date range presets"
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
            <RangeCalendar className="vps-calendar" firstDayOfWeek="mon">
              <CalendarGridView holidays={holidays} isNonWorkingDay={isNonWorkingDay} />
            </RangeCalendar>
          </div>
        </Dialog>
      </DatePickerPopover>
    </AriaDateRangePicker>
  );
}
