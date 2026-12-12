// Menu and Submenu (Linear ENG-006 §6, §8, §14.3; PLT-64). A button opens a popover that
// holds a list of actions, or of choices when the menu has a selection mode. Built on React
// Aria Components (ADR-013): the trigger is a button with aria-haspopup="menu", the list is
// role="menu" with menuitem, menuitemradio or menuitemcheckbox items, and the arrow keys,
// Home, End, type-ahead, Enter, Space, Escape, and Right and Left for submenus are React
// Aria's. The look and the item anatomy are ours.
import type { RegistryIcon } from "../icons/Icon";
import { useRef, type ReactElement, type ReactNode } from "react";
import {
  Header,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger as AriaMenuTrigger,
  Separator,
  SubmenuTrigger,
} from "react-aria-components";
import { Check, ChevronRight, Icon } from "../icons";
import { motionHoverIntent } from "../tokens/generated/numbers";
import type { Key, Placement, Selection } from "../types";
import { Keycap } from "./Keycap";
import { useCoverableOpenState } from "./modalLayer";
import { Popover, popoverOffset, submenuAlignment } from "./Popover";
import { ariaSelection, enabledKeysIn, firstKey, keyOf, selectedSet } from "./selection";
import { parseShortcut, sequenceSeparator, type Platform } from "./shortcut";
import { usePlatform } from "./VultoProvider";

/**
 * Milliseconds the pointer rests on an item before its submenu opens, so that crossing
 * items on the way to a submenu does not open each in turn (hover intent). The keyboard
 * opens a submenu at once with Right. Read from `motion.hover-intent` (ENG-006 §19.2).
 */
export const submenuOpenDelay = motionHoverIntent;

export type MenuSelectionMode = "none" | "single" | "multiple";

/** A menu of actions: nothing is chosen. */
interface NoSelection {
  selectionMode?: "none";
  selectedKey?: never;
  defaultSelectedKey?: never;
  selectedKeys?: never;
  defaultSelectedKeys?: never;
  onSelectionChange?: never;
}

/** A menu of choices, one at a time: a check marks the chosen item. */
interface SingleSelection {
  selectionMode: "single";
  /** The key of the chosen item, for a controlled menu. `null` is no choice. */
  selectedKey?: Key | null;
  defaultSelectedKey?: Key | null;
  /** Hears the key of the chosen item, or `null` when the choice is taken back. */
  onSelectionChange?: (key: Key | null) => void;
  selectedKeys?: never;
  defaultSelectedKeys?: never;
}

/** A menu of choices, any number at once: a check marks each chosen item. */
interface MultipleSelection {
  selectionMode: "multiple";
  /** The keys of the chosen items, for a controlled menu. */
  selectedKeys?: Selection;
  defaultSelectedKeys?: Selection;
  /** Hears the keys of every chosen item. */
  onSelectionChange?: (keys: Set<string>) => void;
  selectedKey?: never;
  defaultSelectedKey?: never;
}

/** How a menu chooses (ENG-006 §19.7): none, one item or several. */
export type MenuSelectionProps = NoSelection | SingleSelection | MultipleSelection;

/** React Aria's selection props for ours. "all" becomes the keys of the enabled items. */
function ariaMenuSelection(
  selection: MenuSelectionProps,
  getEnabledKeys: () => string[],
) {
  if (selection.selectionMode === "single") {
    const { selectedKey, defaultSelectedKey, onSelectionChange } = selection;
    const asSet = (key: Key | null | undefined) =>
      key === undefined ? undefined : new Set(key === null ? [] : [key]);
    return {
      selectionMode: "single" as const,
      selectedKeys: asSet(selectedKey),
      defaultSelectedKeys: asSet(defaultSelectedKey),
      onSelectionChange: (keys: "all" | Iterable<string | number>) =>
        onSelectionChange?.(firstKey(keys)),
    };
  }
  if (selection.selectionMode === "multiple") {
    const { selectedKeys, defaultSelectedKeys, onSelectionChange } = selection;
    return {
      selectionMode: "multiple" as const,
      selectedKeys: ariaSelection(selectedKeys),
      defaultSelectedKeys: ariaSelection(defaultSelectedKeys),
      onSelectionChange: (keys: "all" | Iterable<string | number>) =>
        onSelectionChange?.(selectedSet(keys, getEnabledKeys)),
    };
  }
  return { selectionMode: "none" as const };
}

interface MenuItemBase {
  /** Identifies the item in `onAction` and in the selection. */
  id: Key;
  /** The item's text. It is also what type-ahead matches. */
  children: string;
  /** An optional 16 px icon before the label. */
  icon?: RegistryIcon;
  isDisabled?: boolean;
}

/**
 * A danger item must carry an icon: its red text is not enough on its own (ENG-006 §8),
 * so the glyph is the second signal, beside the label that says what it does.
 */
type DangerFields =
  { isDanger?: false; icon?: RegistryIcon } | { isDanger: true; icon: RegistryIcon };

export type MenuItemProps = MenuItemBase &
  DangerFields & {
    /** A shortcut for the keycaps at the end of the row, such as "E" or "Mod+Backspace". */
    shortcut?: string;
    /** Runs when the item is chosen. For a menu-wide handler use `onAction` on the menu. */
    onAction?: () => void;
    /** Whether choosing the item closes the menu. It does, except in a multiple selection. */
    shouldCloseOnSelect?: boolean;
  };

function Leading({ icon: glyph }: { icon?: RegistryIcon }) {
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
  ...behaviour
}: MenuItemProps) {
  const detected = usePlatform();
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
              <Keycap keys={shortcut} />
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

export type SubmenuItemProps = Pick<
  MenuItemBase,
  "id" | "children" | "icon" | "isDisabled"
> &
  MenuSelectionProps & {
    /** The items of the submenu: MenuItem, MenuSection and MenuSeparator. */
    menu: ReactNode;
    /** The submenu's accessible name. It defaults to the item's label. */
    menuLabel?: string;
    /** Milliseconds of hover before the submenu opens. */
    delay?: number;
    /** Hears every chosen item of the submenu by its key. */
    onAction?: (key: Key) => void;
  };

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

/** What a menu list takes besides its selection. */
interface MenuListProps {
  /** Hears every chosen item by its key. */
  onAction?: (key: Key) => void;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** What the menu shows when it has no items, such as a filter that matched nothing. */
  renderEmptyState?: () => ReactNode;
  /** MenuItem, MenuSection, SubmenuItem and MenuSeparator. */
  children: ReactNode;
}

export type MenuProps = MenuSelectionProps &
  MenuListProps & {
    /** Moves focus into the menu when it shows: to the first item, or to the last. */
    autoFocus?: boolean | "first" | "last";
  };

/**
 * The list on its own, for a submenu and for docs that show a menu without opening one. To
 * open a menu from a button use MenuTrigger.
 */
export function Menu(props: MenuProps) {
  const {
    children,
    onAction,
    autoFocus,
    renderEmptyState,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledby,
  } = props;
  const menu = useRef<HTMLDivElement>(null);
  // A trigger, whether a button or a submenu item, lends the list its own name as
  // aria-labelledby, which wins over aria-label. When this menu is given a name of its own,
  // null removes the lent one; undefined would leave it in place.
  const ownName =
    ariaLabel && !ariaLabelledby
      ? { "aria-labelledby": null as unknown as undefined }
      : { "aria-labelledby": ariaLabelledby };
  return (
    <AriaMenu
      ref={menu}
      // eslint-disable-next-line react-hooks/refs -- closure reads menu.current only inside onSelectionChange handler, never during render
      {...ariaMenuSelection(props, () =>
        enabledKeysIn(menu.current, '.vps-menu__item[role="menuitemcheckbox"]'),
      )}
      onAction={onAction && ((key) => onAction(keyOf(key)))}
      // eslint-disable-next-line jsx-a11y/no-autofocus -- forwards caller-controlled autoFocus to React Aria Menu
      autoFocus={autoFocus}
      renderEmptyState={renderEmptyState && (() => renderEmptyState())}
      aria-label={ariaLabel}
      {...ownName}
      className="vps-menu"
    >
      {children}
    </AriaMenu>
  );
}

export type MenuTriggerProps = MenuSelectionProps &
  MenuListProps & {
    /** One Vulto button or icon button, which opens the menu. It needs an accessible name. */
    trigger: ReactElement;
    /** Where the menu sits beside the button. Below it, aligned to its start, unless set. */
    placement?: Placement;
    /**
     * Controlled open state. Controlled overlays are owned by the caller and must close
     * themselves when a modal opens (ENG-006 §19.4; see `useIsModalOpen`).
     */
    isOpen?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (isOpen: boolean) => void;
  };

/**
 * A button and the menu it opens. `onAction` hears every chosen item by its key; with
 * `selectionMode` the items are choices: `selectedKey` holds the chosen one, or `selectedKeys`
 * the chosen ones.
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
