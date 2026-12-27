// Property list and Property row (Linear ENG-006 §6, §8, §13.4, §16; ADR-013; PLT-70). The
// side panel's list of facts about an object: a muted label and a value. Semantically a
// description list: <dl>, with <dt> for the label and <dd> for the value.
//
// Read-only, the value is plain content and takes no focus. Editable, the value is one button
// that opens its editor: a Menu of one or several choices, a calendar or a duration (PLT-136), with
// no chevron: the hover fill and the focus ring say it can be changed (§13.4). The button's
// name is the label and the value, "Assignee: Ayesha Khan", so a screen reader hears what it
// changes. A value that is not set is "—" to the eye and "None" to a screen reader.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import type { BusinessDate, Key, Selection } from "../types";
import { Button } from "./Button";
import type { DatePickerProps } from "./DatePicker";
import { CalendarPanel } from "./datePickerShared";
import { DurationField, type DurationFieldProps } from "./DurationField";
import { MenuItem, MenuTrigger } from "./Menu";
import { useCoverableOpenState } from "./modalLayer";
import { PopoverTrigger } from "./Popover";

export interface PropertyOption {
  /** What the row reports when this choice is made. */
  id: Key;
  /** The choice's text. It is also the new value's text. */
  label: string;
  icon?: RegistryIcon;
  isDisabled?: boolean;
}

export interface PropertyListProps {
  /** Names the list for assistive technology: "Properties". Required. */
  "aria-label": string;
  /** `PropertyRow`s. */
  children: ReactNode;
}

/** The list: a `<dl>`. Rows are wrapped in a `<div>` each, which HTML allows inside a `<dl>`. */
export function PropertyList({ children, ...props }: PropertyListProps) {
  return (
    <dl className="vps-property-list" {...props}>
      {children}
    </dl>
  );
}

/** What a screen reader hears for a value that is not set. */
export const emptyValueName = "None";
/** What the eye sees for a value that is not set. */
export const emptyValueMark = "—";

interface BaseProps {
  /** The property's name: "Assignee". Sentence case, one line. */
  label: string;
  /**
   * The value as plain text: "Ayesha Khan". It is the visible text unless `children` is
   * given, the whole of it is in the `title`, and it is the value in the editable button's
   * name. Leave it out, with no `children`, for a value that is not set.
   */
  value?: string;
  /**
   * What the value is, in words, when `children` shows more than text: a chip, a date chip.
   * It names the editable button. Falls back to `value`.
   */
  valueText?: string;
  /** Before the value's text: an avatar, a status glyph, a priority icon. Decoration. */
  leading?: ReactNode;
  /** The value as your own content: a label chip, a date chip. It replaces the text. */
  children?: ReactNode;
}

export interface ReadOnlyPropertyRowProps extends BaseProps {
  /** A read-only row takes no focus and has no button. It is read-only unless `options` is set. */
  options?: undefined;
  menu?: undefined;
  calendar?: undefined;
  duration?: undefined;
  selectionMode?: undefined;
}

interface EditableProps extends BaseProps {
  /**
   * Controlled open state of the editor, so an app shortcut can open it. Close it when a modal
   * opens over the page (ENG-006 §19.4; see `useIsModalOpen`).
   */
  isOpen?: boolean;
  /** Opens the editor without a press. */
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  isDisabled?: boolean;
}

export interface EditablePropertyRowProps extends EditableProps {
  /** The choices of the menu the value opens. Set this, or `menu`, to make the row editable. */
  options?: readonly PropertyOption[];
  selectionMode?: "single";
  /** The key of the chosen option, for a controlled row. */
  selectedKey?: Key | null;
  /** Hears the key of the chosen option. */
  onSelectionChange?: (key: Key) => void;
  /**
   * Your own menu items, for choices with a shortcut, a danger item or a submenu: build them
   * with `MenuItem`. Used instead of `options`.
   */
  menu?: ReactNode;
  /** Runs for the items of `menu`, by key. */
  onAction?: (key: Key) => void;
  calendar?: undefined;
  duration?: undefined;
}

/** A row whose value is several of the options, such as labels. The menu stays open. */
export interface MultiplePropertyRowProps extends EditableProps {
  options: readonly PropertyOption[];
  selectionMode: "multiple";
  /** The keys of the chosen options, for a controlled row. */
  selectedKeys?: Selection;
  /** Hears the keys of every chosen option. */
  onSelectionChange?: (keys: Set<string>) => void;
  menu?: undefined;
  calendar?: undefined;
  duration?: undefined;
}

/** What the calendar of a date row takes. The same props as `DatePicker`. */
export interface PropertyCalendar extends Pick<
  DatePickerProps,
  "minValue" | "maxValue" | "holidays" | "isNonWorkingDay" | "isDateUnavailable"
> {
  value?: BusinessDate | null;
  /** Hears the chosen day, or `null` when the date is cleared. The calendar closes. */
  onChange?: (date: BusinessDate | null) => void;
  /** The text of a button that takes the date away: "Clear date". Without it there is none. */
  clearLabel?: string;
}

/** A row whose value opens a calendar. */
export interface DatePropertyRowProps extends EditableProps {
  calendar: PropertyCalendar;
  options?: undefined;
  menu?: undefined;
  duration?: undefined;
  selectionMode?: undefined;
}

/** What the field of a duration row takes. The same props as `DurationField`. */
export interface PropertyDuration extends Pick<
  DurationFieldProps,
  "min" | "max" | "allowsNegative" | "description" | "validate"
> {
  /** In whole minutes, or `null` when there is none. */
  value?: number | null;
  /** Hears the minutes on Enter, and when the field is left. Escape changes nothing. */
  onChange?: (minutes: number | null) => void;
}

/** A row whose value opens a duration field. */
export interface DurationPropertyRowProps extends EditableProps {
  duration: PropertyDuration;
  options?: undefined;
  menu?: undefined;
  calendar?: undefined;
  selectionMode?: undefined;
}

type EditorProps =
  | EditablePropertyRowProps
  | MultiplePropertyRowProps
  | DatePropertyRowProps
  | DurationPropertyRowProps;

export type PropertyRowProps = ReadOnlyPropertyRowProps | EditorProps;

function Content({
  value,
  leading,
  children,
}: Pick<BaseProps, "value" | "leading" | "children">) {
  if (children === undefined && value === undefined) {
    return (
      <span className="vps-property-row__content" data-empty="">
        <span className="vps-property-row__text" aria-hidden="true">
          {emptyValueMark}
        </span>
        <span className="vps-property-row__none">{emptyValueName}</span>
      </span>
    );
  }
  return (
    <span className="vps-property-row__content">
      {leading ? (
        <span className="vps-property-row__leading" aria-hidden="true">
          {leading}
        </span>
      ) : null}
      {children ?? (
        <span className="vps-property-row__text" title={value}>
          {value}
        </span>
      )}
    </span>
  );
}

/** Label-value row for inspector or object-page panels, optionally inline-editable. */
export function PropertyRow(props: PropertyRowProps) {
  const { label, value, valueText, leading, children } = props;
  const editable = [props.options, props.menu, props.calendar, props.duration].some(
    (editor) => editor !== undefined,
  );
  const isEmpty = children === undefined && value === undefined;
  const content = <Content value={value} leading={leading} children={children} />;
  const valueName = valueText ?? value ?? emptyValueName;
  return (
    <div className="vps-property-row" data-editable={editable ? "" : undefined}>
      <dt className="vps-property-row__label" title={label}>
        {label}
      </dt>
      <dd className="vps-property-row__value" data-empty={isEmpty ? "" : undefined}>
        {editable ? (
          <Editable {...(props as EditorProps)} name={`${label}: ${valueName}`}>
            {content}
          </Editable>
        ) : (
          content
        )}
      </dd>
    </div>
  );
}

function Editable({
  name,
  children,
  ...props
}: EditorProps & { name: string; children: ReactNode }) {
  return (
    <span className="vps-property-row__editable">
      <Editor {...props} name={name} />
      <span className="vps-property-row__shown" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}

function Editor({ name, ...props }: EditorProps & { name: string }) {
  const { label, isOpen, defaultOpen, onOpenChange, isDisabled } = props;
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  // The button has no text of its own: it is the whole editable area, named by the label and
  // the value. What the eye sees is drawn above it and hidden from assistive technology, so
  // the name is one string and nothing is read twice.
  const trigger = (
    <AriaButton
      className="vps-property-row__button"
      aria-label={name}
      isDisabled={isDisabled}
    />
  );
  const overlay = { trigger, isOpen: open, onOpenChange: setOpen };
  if (props.calendar) {
    return (
      <PopoverTrigger {...overlay} label={label}>
        <CalendarEditor {...props.calendar} onClose={() => setOpen(false)} />
      </PopoverTrigger>
    );
  }
  if (props.duration) {
    return (
      <PopoverTrigger {...overlay} label={label}>
        <DurationEditor
          {...props.duration}
          label={label}
          onClose={() => setOpen(false)}
        />
      </PopoverTrigger>
    );
  }
  if (props.selectionMode === "multiple") {
    return (
      <MenuTrigger
        {...overlay}
        aria-label={name}
        selectionMode="multiple"
        selectedKeys={props.selectedKeys}
        onSelectionChange={props.onSelectionChange}
      >
        {items(props.options)}
      </MenuTrigger>
    );
  }
  const { options, menu, selectedKey, onSelectionChange, onAction } = props;
  return (
    <MenuTrigger
      {...overlay}
      {...(options
        ? {
            selectionMode: "single" as const,
            selectedKey: selectedKey ?? undefined,
            // Choosing the current value again is no change, so null is not reported.
            onSelectionChange: (key: Key | null) => {
              if (key !== null) onSelectionChange?.(key);
            },
          }
        : { onAction })}
      aria-label={name}
    >
      {options ? items(options) : menu}
    </MenuTrigger>
  );
}

const items = (options: readonly PropertyOption[]) =>
  options.map((option) => (
    <MenuItem
      key={option.id}
      id={option.id}
      icon={option.icon}
      isDisabled={option.isDisabled}
    >
      {option.label}
    </MenuItem>
  ));

function CalendarEditor({
  value,
  onChange,
  clearLabel,
  onClose,
  ...calendar
}: PropertyCalendar & { onClose: () => void }) {
  const choose = (date: BusinessDate | null) => {
    if (date !== (value ?? null)) onChange?.(date);
    onClose();
  };
  return (
    <div className="vps-property-row__calendar">
      <CalendarPanel {...calendar} value={value ?? null} onChange={choose} />
      {clearLabel && value ? (
        <Button variant="ghost" size="sm" onPress={() => choose(null)}>
          {clearLabel}
        </Button>
      ) : null}
    </div>
  );
}

function DurationEditor({
  value,
  onClose,
  ...field
}: PropertyDuration & { label: string; onClose: () => void }) {
  return (
    // Enter submits, and the field commits before that; a wrong value stops the submit. The
    // event ends here, so a form around the panel does not hear it through the popover.
    <form
      className="vps-property-row__duration"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/no-autofocus -- the editor was just opened */}
      <DurationField {...field} defaultValue={value ?? null} autoFocus />
    </form>
  );
}
