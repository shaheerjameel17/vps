// Sidebar (Linear ENG-006 §6, §8, §13.4, §14.5, §16; ADR-013; PLT-65). The app's navigation:
// a nav landmark with a switcher row at the top and, below it, items and collapsible
// sections. Built on React Aria Components: items are Links (router-agnostic: they take an
// `href`, so React Aria's RouterProvider makes them client-side navigation), a section is a
// Disclosure with aria-expanded and aria-controls, and the switcher opens the PLT-64 Menu.
// The look and the anatomy are ours.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Disclosure,
  DisclosurePanel,
  Heading,
  Link,
} from "react-aria-components";
import { ChevronDown, ChevronRight, Icon, Plus, Search } from "../icons";
import type { HeadingLevel } from "../types";
import { IconButton } from "./Button";
import { commandPaletteShortcut } from "./commandPaletteShortcut";
import { MenuTrigger, type MenuTriggerProps } from "./Menu";

export interface SidebarProps {
  /** Names the landmark for assistive technology: "Primary". Required: a page can have more than one nav. */
  "aria-label": string;
  /** The switcher row: a `SidebarSwitcher`. */
  header?: ReactNode;
  /** `SidebarItem`s and `SidebarSection`s, in order. */
  children: ReactNode;
  /** Optional footer pinned to the bottom below the navigation list (user/profile or help links). */
  footer?: ReactNode;
}

/**
 * The sidebar: a `nav` landmark. Its width is `size.nav.sidebar`, and it scrolls on its own
 * when the items do not fit, with the switcher kept at the top and an optional footer pinned
 * to the bottom.
 */
export function Sidebar({
  header,
  children,
  footer,
  "aria-label": ariaLabel,
}: SidebarProps) {
  return (
    <nav className="vps-sidebar" aria-label={ariaLabel}>
      {header ? <div className="vps-sidebar__header">{header}</div> : null}
      <ul className="vps-sidebar__list vps-sidebar__body">{children}</ul>
      {footer ? <div className="vps-sidebar__footer">{footer}</div> : null}
    </nav>
  );
}

export interface SidebarSwitcherProps extends Pick<
  MenuTriggerProps,
  "onAction" | "placement" | "isOpen" | "defaultOpen" | "onOpenChange"
> {
  /** The workspace or product name. It is also the button's accessible name. */
  label: string;
  /** One or two letters for the mark before the name. It defaults to the name's first letter. */
  mark?: string;
  /** The menu's accessible name. It defaults to "<label> menu". */
  menuLabel?: string;
  /** The items of the menu: `MenuItem`, `MenuSection`, `SubmenuItem` and `MenuSeparator`. */
  children: ReactNode;
  /**
   * Adds a ghost search icon button after the name (ENG-006 §14.5). It opens the command
   * palette: the page owns that, so it hears the press here.
   */
  onSearch?: () => void;
  /** The search button's name and tooltip. */
  searchLabel?: string;
  /** The search button's tooltip keycaps. It is the palette's own shortcut, Mod+K. */
  searchShortcut?: string;
  /** Adds an outlined circle "new" button after the search button (ENG-006 §14.5). */
  onNew?: () => void;
  /** The "new" button's name and tooltip. */
  newLabel?: string;
  /** The "new" button's tooltip keycaps. It is PRD-008's create key, C. */
  newShortcut?: string;
}

/**
 * The switcher row at the top: a mark, the name and a chevron. It is a button with
 * aria-haspopup="menu" that opens a Menu, so Enter, Space and Arrow Down open it and
 * Escape closes it and returns focus here. With `onSearch` and `onNew` the row also holds
 * a search and a "new" icon button, each with a tooltip and keycaps.
 */
export function SidebarSwitcher({
  label,
  mark,
  menuLabel,
  children,
  onSearch,
  searchLabel = "Search",
  searchShortcut = commandPaletteShortcut,
  onNew,
  newLabel = "New",
  newShortcut = "C",
  ...menu
}: SidebarSwitcherProps) {
  const switcher = (
    <MenuTrigger
      {...menu}
      aria-label={menuLabel ?? `${label} menu`}
      trigger={
        <AriaButton className="vps-sidebar__switcher">
          <span className="vps-sidebar__mark" aria-hidden="true">
            {mark ?? label.slice(0, 1)}
          </span>
          <span className="vps-sidebar__switcher-label" title={label}>
            {label}
          </span>
          <span className="vps-sidebar__switcher-chevron" aria-hidden="true">
            <Icon icon={ChevronDown} size="md" color="inherit" />
          </span>
        </AriaButton>
      }
    >
      {children}
    </MenuTrigger>
  );
  if (!onSearch && !onNew) return switcher;
  return (
    <div className="vps-sidebar__switcher-row">
      {switcher}
      {onSearch ? (
        <IconButton
          icon={Search}
          label={searchLabel}
          shortcut={searchShortcut}
          onPress={onSearch}
          variant="ghost"
          size="sm"
        />
      ) : null}
      {onNew ? (
        <IconButton
          icon={Plus}
          label={newLabel}
          shortcut={newShortcut}
          onPress={onNew}
          variant="secondary"
          size="sm"
        />
      ) : null}
    </div>
  );
}

export interface SidebarItemAction {
  icon: RegistryIcon;
  /** What the action does. It is the button's name and its tooltip: "New project". */
  label: string;
  /** Runs when the action's button is pressed. */
  onAction: () => void;
  /** Shown in the tooltip as keycaps. */
  shortcut?: string;
}

interface RowProps {
  /** Where the item goes. With React Aria's RouterProvider it navigates without a reload. */
  href: string;
  label: string;
  icon: RegistryIcon;
  /** An optional count after the label, in muted text: unread items, say. */
  count?: number;
  /** The page the user is on. It sets aria-current="page" and the neutral active state. */
  isCurrent?: boolean;
  /**
   * An optional icon button that appears on hover and when focus is inside the row. It is a
   * shortcut, never the only way to do the thing: the page the item opens offers it too.
   */
  action?: SidebarItemAction;
}

function Row({
  href,
  label,
  icon,
  count,
  isCurrent,
  action,
  nested,
}: RowProps & { nested?: boolean }) {
  return (
    <div className="vps-sidebar__row" data-has-action={action ? "" : undefined}>
      <Link
        href={href}
        className="vps-sidebar__item"
        aria-current={isCurrent ? "page" : undefined}
        data-nested={nested ? "" : undefined}
      >
        <span className="vps-sidebar__icon">
          <Icon icon={icon} size="md" color="inherit" />
        </span>
        {/* A long label is cut with an ellipsis; the whole label is in the title and in
            the markup, so the accessible name is not shortened. */}
        <span className="vps-sidebar__label" title={label}>
          {label}
        </span>
        {count === undefined ? null : <span className="vps-sidebar__count">{count}</span>}
      </Link>
      {action ? (
        <span className="vps-sidebar__action">
          <IconButton
            icon={action.icon}
            label={action.label}
            shortcut={action.shortcut}
            onPress={action.onAction}
            variant="ghost"
            size="sm"
            tooltipPlacement="end"
          />
        </span>
      ) : null}
    </div>
  );
}

/** An item one level down: the same row, indented, and it cannot hold items of its own. */
export function SidebarSubItem(props: RowProps) {
  return (
    <li className="vps-sidebar__entry">
      <Row {...props} nested />
    </li>
  );
}

export interface SidebarItemProps extends RowProps {
  /** `SidebarSubItem`s, one level, shown below the item and indented. */
  children?: ReactNode;
}

/** A navigation link: an icon, a label and an optional count. */
export function SidebarItem({ children, ...row }: SidebarItemProps) {
  return (
    <li className="vps-sidebar__entry">
      <Row {...row} />
      {children ? (
        <ul className="vps-sidebar__list vps-sidebar__nested">{children}</ul>
      ) : null}
    </li>
  );
}

export interface SidebarSectionProps {
  /** The section label, in sentence case: "Delivery". It is the disclosure button's name. */
  title: string;
  /** `SidebarItem`s. */
  children: ReactNode;
  /** Controlled: whether the section is open. */
  isExpanded?: boolean;
  /** Uncontrolled: whether the section starts open. It does, unless this is false. */
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  /** The heading level of the label. A sidebar sits below the page's h1, so it is 2. */
  headingLevel?: HeadingLevel;
}

/**
 * A group of items under a label that collapses and expands. The label is a button inside a
 * heading, with aria-expanded and aria-controls; Enter and Space toggle it. The chevron
 * turns within motion.fast, and with reduced motion it is swapped, not turned.
 */
export function SidebarSection({
  title,
  children,
  isExpanded,
  defaultExpanded = true,
  onExpandedChange,
  headingLevel = 2,
}: SidebarSectionProps) {
  return (
    <li className="vps-sidebar__entry">
      <Disclosure
        className="vps-sidebar__section"
        isExpanded={isExpanded}
        defaultExpanded={isExpanded === undefined ? defaultExpanded : undefined}
        onExpandedChange={onExpandedChange}
      >
        <Heading level={headingLevel} className="vps-sidebar__heading">
          <AriaButton slot="trigger" className="vps-sidebar__section-button">
            <span className="vps-sidebar__section-label">{title}</span>
            <span className="vps-sidebar__chevron" aria-hidden="true">
              <span className="vps-sidebar__chevron-down">
                <Icon icon={ChevronDown} size="sm" color="inherit" />
              </span>
              <span className="vps-sidebar__chevron-right">
                <Icon icon={ChevronRight} size="sm" color="inherit" />
              </span>
            </span>
          </AriaButton>
        </Heading>
        <DisclosurePanel className="vps-sidebar__panel">
          <ul className="vps-sidebar__list">{children}</ul>
        </DisclosurePanel>
      </Disclosure>
    </li>
  );
}
