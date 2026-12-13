// Property list and Property row (Linear ENG-006 §6, §8, §13.4, §16; ADR-013; PLT-70). The
// side panel's list of facts about an object: a muted label and a value. Semantically a
// description list: <dl>, with <dt> for the label and <dd> for the value.
//
// Read-only, the value is plain content and takes no focus. Editable, the value is one button
// that opens a Menu of choices (a single selection, with a check on the current one), with
// no chevron: the hover fill and the focus ring say it can be changed (§13.4). The button's
// name is the label and the value, "Assignee: Ayesha Khan", so a screen reader hears what it
// changes. A value that is not set is "—" to the eye and "None" to a screen reader.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import type { Key } from "../types";
import { MenuItem, MenuTrigger } from "./Menu";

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
}

export interface EditablePropertyRowProps extends BaseProps {
  /** The choices of the menu the value opens. Set this, or `menu`, to make the row editable. */
  options?: readonly PropertyOption[];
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
  /** Opens the menu without a press, for docs. */
  defaultOpen?: boolean;
  isDisabled?: boolean;
}

export type PropertyRowProps = ReadOnlyPropertyRowProps | EditablePropertyRowProps;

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
  const editable = props.options !== undefined || props.menu !== undefined;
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
          <Editable {...props} name={`${label}: ${valueName}`}>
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
  options,
  menu,
  selectedKey,
  onSelectionChange,
  onAction,
  defaultOpen,
  isDisabled,
  name,
  children,
}: EditablePropertyRowProps & { name: string; children: ReactNode }) {
  return (
    <span className="vps-property-row__editable">
      <MenuTrigger
        trigger={
          // The button has no text of its own: it is the whole editable area, named by the
          // label and the value. What the eye sees is drawn above it and hidden from
          // assistive technology, so the name is one string and nothing is read twice.
          <AriaButton
            className="vps-property-row__button"
            aria-label={name}
            isDisabled={isDisabled}
          />
        }
        defaultOpen={defaultOpen}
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
        {options
          ? options.map((option) => (
              <MenuItem
                key={option.id}
                id={option.id}
                icon={option.icon}
                isDisabled={option.isDisabled}
              >
                {option.label}
              </MenuItem>
            ))
          : menu}
      </MenuTrigger>
      <span className="vps-property-row__shown" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}
