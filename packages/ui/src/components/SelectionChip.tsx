// Selection chip (Linear ENG-006 §6, §14.1; PLT-61). Pills in a group that choose one value
// or several, and can offer a remove button. Built on React Aria Components' TagGroup: a
// grid, so Tab enters the group once and the arrow keys move between chips; Space and Enter
// select, and Backspace or Delete remove a chip that can be removed (ADR-013).
import type { LucideIcon } from "lucide-react";
import {
  Button as AriaButton,
  Tag,
  TagGroup,
  TagList,
  type Key,
  type Selection,
} from "react-aria-components";
import { Check, Icon, X } from "../icons";
import "./SelectionChip.css";

export interface SelectionChipItem {
  /** What the group reports when this chip is chosen or removed. */
  id: string;
  /** The text of the chip. It is also what type-ahead and the remove button's name use. */
  label: string;
  /** An optional 14 px icon before the label. A check replaces it while selected. */
  icon?: LucideIcon;
  isDisabled?: boolean;
}

export interface SelectionChipGroupProps {
  /** Names the group for assistive technology: "Assignees". It is not drawn. */
  label: string;
  items: readonly SelectionChipItem[];
  /** One chip at a time, or any number. */
  selectionMode?: "single" | "multiple";
  /** The ids of the chosen chips, for a controlled group. */
  selectedIds?: Iterable<string>;
  defaultSelectedIds?: Iterable<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /**
   * Gives every chip a remove button and makes Backspace and Delete remove the focused
   * chip. The group reports the ids; the app owns the list, so it must drop them from
   * `items`.
   */
  onRemove?: (ids: Set<string>) => void;
  isDisabled?: boolean;
}

const ids = (keys: Iterable<Key>) => new Set([...keys].map(String));

/** React Aria reports "all" for Mod+A in a multiple group; this turns it into ids. */
function selectedIdsOf(selection: Selection, items: readonly SelectionChipItem[]) {
  return selection === "all"
    ? new Set(items.filter((item) => !item.isDisabled).map((item) => item.id))
    : ids(selection);
}

export function SelectionChipGroup({
  label,
  items,
  selectionMode = "single",
  selectedIds,
  defaultSelectedIds,
  onSelectionChange,
  onRemove,
  isDisabled,
}: SelectionChipGroupProps) {
  return (
    <TagGroup
      aria-label={label}
      className="vps-selection-chips"
      selectionMode={selectionMode}
      selectedKeys={selectedIds ? new Set(selectedIds) : undefined}
      defaultSelectedKeys={defaultSelectedIds ? new Set(defaultSelectedIds) : undefined}
      onSelectionChange={(selection) =>
        onSelectionChange?.(selectedIdsOf(selection, items))
      }
      onRemove={onRemove ? (keys) => onRemove(ids(keys)) : undefined}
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
