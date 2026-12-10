// Menu and Submenu (Linear ENG-006 §6, §8, §14.3; PLT-64). A button opens a popover that
// holds a list of actions, or of choices when the menu has a selection mode. Built on React
// Aria Components (ADR-013): the trigger is a button with aria-haspopup="menu", the list is
// role="menu" with menuitem, menuitemradio or menuitemcheckbox items, and the arrow keys,
// Home, End, type-ahead, Enter, Space, Escape, and Right and Left for submenus are React
// Aria's. The look and the item anatomy are ours.
import type { LucideIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import {
  Header,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger as AriaMenuTrigger,
  Separator,
  SubmenuTrigger,
  type Key,
  type MenuProps as AriaMenuProps,
  type Selection,
} from "react-aria-components";
import { Check, ChevronRight, Icon } from "../icons";
import { Keycap, usePlatform } from "./Keycap";
import "./Menu.css";
import { useCoverableOpenState } from "./modalLayer";
import {
  Popover,
  popoverOffset,
  submenuAlignment,
  type PopoverPlacement,
} from "./Popover";
import { parseShortcut, sequenceSeparator, type Platform } from "./shortcut";

/**
 * Milliseconds the pointer rests on an item before its submenu opens, so that crossing
 * items on the way to a submenu does not open each in turn (hover intent). The keyboard
 * opens a submenu at once with Right. ENG-006 gives no number; this is React Aria's own
 * default, set here once. PLT-54 asks for a motion token for it.
 */
export const submenuOpenDelay = 200;

export type MenuSelectionMode = "none" | "single" | "multiple";

interface MenuItemBase {
  /** Identifies the item in `onAction` and in the selection. */
  id: Key;
  /** The item's text. It is also what type-ahead matches. */
  children: string;
  /** An optional 16 px icon before the label. */
  icon?: LucideIcon;
  isDisabled?: boolean;
}

/**
 * A danger item must carry an icon: its red text is not enough on its own (ENG-006 §8),
 * so the glyph is the second signal, beside the label that says what it does.
 */
type DangerFields =
  { isDanger?: false; icon?: LucideIcon } | { isDanger: true; icon: LucideIcon };

export type MenuItemProps = MenuItemBase &
  DangerFields & {
    /** A shortcut for the keycaps at the end of the row, such as "E" or "Mod+Backspace". */
    shortcut?: string;
    /** Overrides the detected platform for Mod in the shortcut. */
    platform?: Platform;
    /** Runs when the item is chosen. For a menu-wide handler use `onAction` on the menu. */
    onAction?: () => void;
    /** Whether choosing the item closes the menu. It does, except in a multiple selection. */
    shouldCloseOnSelect?: boolean;
  };

function Leading({ icon: glyph }: { icon?: LucideIcon }) {
  return glyph ? (
    <span className="vps-menu__icon">
      <Icon icon={glyph} size="md" color="inherit" />
    </span>
  ) : null;
}

/**
 * The words an item is named by when it shows a shortcut: its label, then the keys as they
 * are drawn. WCAG 2.5.3 wants the visible text inside the accessible name, and the keycaps
 * are visible text, so the name ends with them ("Copy link Ctrl Shift C"), and a screen
 * reader reads the keys that the sighted user sees.
 */
function nameWithShortcut(label: string, shortcut: string, platform: Platform): string {
  const keys = parseShortcut(shortcut, platform)
    .map((chord) => chord.map((key) => key.glyph).join(" "))
    .join(sequenceSeparator);
  return `${label} ${keys}`;
}

/**
 * One row: an optional icon, the label, an optional shortcut as keycaps, and then either a
 * submenu chevron or, in a menu with a selection mode, a check for the chosen items. A
 * chosen item shows a check; colour alone never says what is chosen (ENG-006 §8).
 */
export function MenuItem({
  children,
  icon,
  isDanger,
  shortcut,
  platform,
  ...behaviour
}: MenuItemProps) {
  const detected = usePlatform(platform);
  return (
    <AriaMenuItem
      {...behaviour}
      textValue={children}
      aria-label={shortcut ? nameWithShortcut(children, shortcut, detected) : undefined}
      className="vps-menu__item"
      data-danger={isDanger ? "" : undefined}
    >
      {({ hasSubmenu, isSelected, selectionMode }) => (
        <>
          <Leading icon={icon} />
          <span className="vps-menu__label">{children}</span>
          {/* A space between the label and the keys, so the visible text reads as words. */}
          {shortcut ? " " : null}
          {shortcut ? (
            <span className="vps-menu__shortcut">
              <Keycap keys={shortcut} platform={platform} />
            </span>
          ) : null}
          {hasSubmenu ? (
            <span className="vps-menu__end" aria-hidden="true">
              <Icon icon={ChevronRight} size="md" color="inherit" />
            </span>
          ) : selectionMode !== "none" ? (
            <span className="vps-menu__end" aria-hidden="true">
              {isSelected ? <Icon icon={Check} size="md" color="inherit" /> : null}
            </span>
          ) : null}
        </>
      )}
    </AriaMenuItem>
  );
}

export interface SubmenuItemProps extends Pick<
  MenuItemBase,
  "id" | "children" | "icon" | "isDisabled"
> {
  /** The items of the submenu: MenuItem, MenuSection and MenuSeparator. */
  menu: ReactNode;
  /** The submenu's accessible name. It defaults to the item's label. */
  menuLabel?: string;
  /** Milliseconds of hover before the submenu opens. */
  delay?: number;
  selectionMode?: MenuSelectionMode;
  selectedKeys?: Selection;
  defaultSelectedKeys?: Iterable<Key>;
  onSelectionChange?: (keys: Selection) => void;
  onAction?: (key: Key) => void;
}

/**
 * An item that opens a submenu: Right opens it and moves into it, Left closes it, and
 * resting the pointer on the item opens it after `submenuOpenDelay`.
 */
export function SubmenuItem({
  menu,
  menuLabel,
  delay = submenuOpenDelay,
  children,
  icon,
  isDisabled,
  id,
  ...submenu
}: SubmenuItemProps) {
  return (
    <SubmenuTrigger delay={delay}>
      <MenuItem id={id} icon={icon} isDisabled={isDisabled}>
        {children}
      </MenuItem>
      <Popover placement="end top" crossOffset={submenuAlignment} offset={popoverOffset}>
        <Menu aria-label={menuLabel ?? children} {...submenu}>
          {menu}
        </Menu>
      </Popover>
    </SubmenuTrigger>
  );
}

export interface MenuSectionProps {
  /** The section's header, in muted text. It also names the group for assistive technology. */
  title: string;
  children: ReactNode;
}

/** A group of items under a header; the group is role="group", named by the header. */
export function MenuSection({ title, children }: MenuSectionProps) {
  return (
    <AriaMenuSection className="vps-menu__section">
      <Header className="vps-menu__header">{title}</Header>
      {children}
    </AriaMenuSection>
  );
}

/** A hairline between groups of items. */
export function MenuSeparator() {
  return <Separator className="vps-menu__separator" />;
}

export interface MenuProps extends Pick<
  AriaMenuProps<object>,
  | "selectionMode"
  | "selectedKeys"
  | "defaultSelectedKeys"
  | "onSelectionChange"
  | "onAction"
  | "autoFocus"
  | "aria-label"
  | "aria-labelledby"
  | "renderEmptyState"
> {
  children: ReactNode;
}

/**
 * The list on its own, for a submenu and for docs that show a menu without opening one. To
 * open a menu from a button use MenuTrigger.
 */
export function Menu({ children, ...behaviour }: MenuProps) {
  // A trigger, whether a button or a submenu item, lends the list its own name as
  // aria-labelledby, which wins over aria-label. When this menu is given a name of its own,
  // null removes the lent one; undefined would leave it in place.
  const ownName =
    behaviour["aria-label"] && !behaviour["aria-labelledby"]
      ? { "aria-labelledby": null as unknown as undefined }
      : {};
  return (
    <AriaMenu {...behaviour} {...ownName} className="vps-menu">
      {children}
    </AriaMenu>
  );
}

export interface MenuTriggerProps extends Omit<MenuProps, "autoFocus"> {
  /** One Vulto button or icon button, which opens the menu. It needs an accessible name. */
  trigger: ReactElement;
  placement?: PopoverPlacement;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/**
 * A button and the menu it opens. `onAction` hears every chosen item by its id; with
 * `selectionMode` the items are choices, and `selectedKeys` holds the chosen ones.
 */
export function MenuTrigger({
  trigger,
  placement,
  isOpen,
  defaultOpen,
  onOpenChange,
  children,
  ...behaviour
}: MenuTriggerProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  return (
    <AriaMenuTrigger isOpen={open} onOpenChange={setOpen}>
      {trigger}
      <Popover placement={placement}>
        <Menu {...behaviour}>{children}</Menu>
      </Popover>
    </AriaMenuTrigger>
  );
}
