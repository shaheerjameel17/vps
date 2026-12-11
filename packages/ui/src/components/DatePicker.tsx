// DatePicker (Linear ENG-006 §6, §8, §14.1, §14.3, §19.4, §19.7; DOM-006; ADR-013;
// PLT-99). A segmented date input paired with a Monday-first calendar popover using
// BusinessDate (YYYY-MM-DD) values. Never throws on invalid input.
import {
  Button as AriaButton,
  Calendar,
  DatePicker as AriaDatePicker,
  Dialog,
  Group,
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
  resolvePlaceholderValue,
  SegmentedDateInput,
  toCalendarDate,
  type DateHoliday,
  type DatePickerSize,
} from "./datePickerShared";
import { Description, FieldError, Label, type FieldTextProps } from "./Field";
import { useCoverableOpenState } from "./modalLayer";
import { useToday } from "./VultoProvider";

export type { DateHoliday, DatePickerSize } from "./datePickerShared";

export interface DatePickerProps extends FieldTextProps {
  /** Controlled date as `YYYY-MM-DD`, or `null` when empty. */
  value?: BusinessDate | null;
  /** Uncontrolled initial date as `YYYY-MM-DD`, or `null` when empty. */
  defaultValue?: BusinessDate | null;
  /** Called with `YYYY-MM-DD` when a valid date is selected, or `null` when cleared. */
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
  const providerToday = useToday();
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);

  const controlledValue = value !== undefined ? toCalendarDate(value) : undefined;
  const initialValue =
    defaultValue !== undefined ? toCalendarDate(defaultValue) : undefined;

  return (
    <AriaDatePicker
      {...behaviour}
      className="vps-field vps-date-picker"
      data-kind="date-picker"
      data-size={size}
      firstDayOfWeek="mon"
      value={controlledValue}
      defaultValue={initialValue}
      onChange={(next) => {
        onChange?.(fromCalendarDate(next));
      }}
      minValue={toCalendarDate(minValue) ?? undefined}
      maxValue={toCalendarDate(maxValue) ?? undefined}
      placeholderValue={resolvePlaceholderValue(placeholder, providerToday)}
      isDateUnavailable={
        isDateUnavailable
          ? (date) => isDateUnavailable(date.toString() as BusinessDate)
          : undefined
      }
      validate={validate ? (next) => validate(fromCalendarDate(next)) : undefined}
      isOpen={open}
      onOpenChange={setOpen}
    >
      <Label>{label}</Label>
      <Group className="vps-control vps-date-picker__box" data-size={size}>
        <SegmentedDateInput />
        <AriaButton className="vps-date-picker__trigger" aria-label={triggerLabel}>
          <Icon icon={CalendarIcon} size="md" color="inherit" />
        </AriaButton>
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <DatePickerPopover placement={placement}>
        <Dialog className="vps-date-picker__dialog">
          <Calendar className="vps-calendar" firstDayOfWeek="mon">
            <CalendarGridView holidays={holidays} isNonWorkingDay={isNonWorkingDay} />
          </Calendar>
        </Dialog>
      </DatePickerPopover>
    </AriaDatePicker>
  );
}
