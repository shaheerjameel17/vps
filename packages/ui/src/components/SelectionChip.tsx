// Selection chip (Linear ENG-006 §6, §14.1; PLT-61). Pills in a group that choose one value
// or several, and can offer a remove button. Built on React Aria Components' TagGroup: a
// grid, so Tab enters the group once and the arrow keys move between chips; Space and Enter
// select, and Backspace or Delete remove a chip that can be removed (ADR-013).
import type { RegistryIcon } from "../icons/Icon";
import { Button as AriaButton, Tag, TagGroup, TagList } from "react-aria-components";
import { Check, Icon, X } from "../icons";
import type { Key, Selection } from "../types";
import { ariaSelection, firstKey, selectedSet } from "./selection";

export interface SelectionChipItem {
  /** What the group reports when this chip is chosen or removed. */
  id: Key;
  /** The text of the chip. It is also what type-ahead and the remove button's name use. */
  label: string;
  /** An optional 14 px icon before the label. A check replaces it while selected. */
  icon?: RegistryIcon;
  isDisabled?: boolean;
}

interface GroupProps {
  /** Names the group for assistive technology: "Assignees". It is not drawn. */
  label: string;
  items: readonly SelectionChipItem[];
  /**
   * Gives every chip a remove button and makes Backspace and Delete remove the focused
   * chip. The group reports the keys; the app owns the list, so it must drop them from
   * `items`.
   */
  onRemove?: (keys: Set<string>) => void;
  isDisabled?: boolean;
}

/** One chip at a time (ENG-006 §19.7: single selection). */
interface SingleChipSelection {
  selectionMode?: "single";
  /** The key of the chosen chip, for a controlled group. `null` is no choice. */
  selectedKey?: Key | null;
  defaultSelectedKey?: Key | null;
  /** Hears the key of the chosen chip, or `null` when the choice is taken back. */
  onSelectionChange?: (key: Key | null) => void;
  selectedKeys?: never;
  defaultSelectedKeys?: never;
}

/** Any number of chips (ENG-006 §19.7: multiple selection). */
interface MultipleChipSelection {
  selectionMode: "multiple";
  /** The keys of the chosen chips, for a controlled group. */
  selectedKeys?: Selection;
  defaultSelectedKeys?: Selection;
  /** Hears the keys of every chosen chip. */
  onSelectionChange?: (keys: Set<string>) => void;
  selectedKey?: never;
  defaultSelectedKey?: never;
}

export type SelectionChipGroupProps = GroupProps &
  (SingleChipSelection | MultipleChipSelection);

const asSet = (key: Key | null | undefined) =>
  key === undefined ? undefined : new Set(key === null ? [] : [key]);

/** React Aria's selection props for ours; "all" (Mod+A) becomes the enabled chips' keys. */
function ariaChipSelection(props: SelectionChipGroupProps) {
  const enabled = () =>
    props.items.filter((item) => !item.isDisabled).map((item) => item.id);
  if (props.selectionMode === "multiple") {
    const { selectedKeys, defaultSelectedKeys, onSelectionChange } = props;
    return {
      selectionMode: "multiple" as const,
      selectedKeys: ariaSelection(selectedKeys),
      defaultSelectedKeys: ariaSelection(defaultSelectedKeys),
      onSelectionChange: (keys: "all" | Iterable<string | number>) =>
        onSelectionChange?.(selectedSet(keys, enabled)),
    };
  }
  const { selectedKey, defaultSelectedKey, onSelectionChange } = props;
  return {
    selectionMode: "single" as const,
    selectedKeys: asSet(selectedKey),
    defaultSelectedKeys: asSet(defaultSelectedKey),
    onSelectionChange: (keys: "all" | Iterable<string | number>) =>
      onSelectionChange?.(firstKey(keys)),
  };
}

/** Group of removable selection chips with roving keyboard navigation. */
export function SelectionChipGroup(props: SelectionChipGroupProps) {
  const { label, items, onRemove, isDisabled } = props;
  return (
    <TagGroup
      aria-label={label}
      className="vps-selection-chips"
      {...ariaChipSelection(props)}
      onRemove={onRemove ? (keys) => onRemove(selectedSet(keys, () => [])) : undefined}
      disabledKeys={isDisabled ? items.map((item) => item.id) : undefined}
    >
      <TagList className="vps-selection-chips__list" items={items}>
        {(item) => (
          <Tag
            id={item.id}
            textValue={item.label}
            isDisabled={item.isDisabled}
            className="vps-selection-chip"
            data-shape="pill"
          >
            {({ allowsRemoving, isSelected }) => (
              <>
                {/* While selected, a check shows, in place of the chip's own icon (§8). */}
                {isSelected ? (
                  <Icon icon={Check} size="sm" color="inherit" />
                ) : item.icon ? (
                  <Icon icon={item.icon} size="sm" color="inherit" />
                ) : null}
                <span className="vps-selection-chip__label">{item.label}</span>
                {allowsRemoving ? (
                  <AriaButton slot="remove" className="vps-selection-chip__remove">
                    <Icon icon={X} size="sm" color="inherit" />
                  </AriaButton>
                ) : null}
              </>
            )}
          </Tag>
        )}
      </TagList>
    </TagGroup>
  );
}
