// Internal shared popover + listbox wrapper (Linear PLT-115, audit A-25).
// Shared by Select, Combobox, and MultiSelect.
import type { ReactNode } from "react";
import { ListBox } from "react-aria-components";
import type { Placement } from "../../types";
import { Popover } from "../Popover";

export interface ListBoxPopoverProps<T extends object> {
  popoverClassName: string;
  listClassName: string;
  placement?: Placement;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  beforeList?: ReactNode;
  items?: Iterable<T>;
  renderEmptyState?: () => ReactNode;
  children: (item: T) => ReactNode;
}

export function ListBoxPopover<T extends object>({
  popoverClassName,
  listClassName,
  placement = "bottom start",
  isOpen,
  onOpenChange,
  beforeList,
  items,
  renderEmptyState,
  children,
}: ListBoxPopoverProps<T>) {
  return (
    <Popover
      className={popoverClassName}
      placement={placement}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      {beforeList}
      <ListBox<T>
        className={listClassName}
        items={items}
        renderEmptyState={renderEmptyState}
      >
        {children}
      </ListBox>
    </Popover>
  );
}
