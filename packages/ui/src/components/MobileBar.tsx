// Mobile bar (Linear ENG-006 §7, §8, §23.1; PLT-101): the main places at the bottom of a narrow
// screen. AppShell shows it at 640 px and below, where the sidebar is a drawer.
import { Button, Link } from "react-aria-components";
import { Icon, type RegistryIcon } from "../icons/Icon";
import type { Key } from "../types";
import { useAppShell } from "./AppShell";
import { devWarnOnce } from "./internal/devWarn";

export interface MobileBarItem {
  id: Key;
  /** One or two short words: "My Work". */
  label: string;
  icon: RegistryIcon;
  /** Where the item goes. With `navigate` on `VultoProvider` it goes without a reload. */
  href?: string;
  /** Runs when the item is pressed, for an item without `href`. */
  onAction?: () => void;
  /** Opens the AppShell's sidebar, for the last item: "More". */
  opensSidebar?: boolean;
  /** A number on the icon, such as unread items. 0 shows nothing, and over 99 is "99+". */
  count?: number;
  /** The page the user is on. */
  isCurrent?: boolean;
}

export interface MobileBarProps {
  /** Names the landmark for assistive technology: "Main". Required. */
  "aria-label": string;
  /** Three to five places. */
  items: readonly MobileBarItem[];
}

const fewestItems = 3;
const mostItems = 5;
const mostCounted = 99;

function Item({
  label,
  icon,
  href,
  onAction,
  opensSidebar = false,
  count = 0,
  isCurrent = false,
}: MobileBarItem) {
  const shell = useAppShell();
  const content = (
    <>
      <span className="vps-mobile-bar__icon">
        <Icon icon={icon} size="lg" color="inherit" />
      </span>
      <span className="vps-mobile-bar__label">{label}</span>
      {count > 0 ? (
        <span className="vps-mobile-bar__count">
          {count > mostCounted ? `${mostCounted}+` : count}
        </span>
      ) : null}
    </>
  );
  const shared = {
    className: "vps-mobile-bar__item",
    "aria-current": isCurrent ? ("page" as const) : undefined,
  };
  if (href !== undefined) {
    return (
      <Link {...shared} href={href} onPress={onAction}>
        {content}
      </Link>
    );
  }
  const isToggle = opensSidebar && shell?.isOverlay;
  return (
    <Button
      {...shared}
      aria-expanded={isToggle ? shell.isSidebarOpen : undefined}
      aria-controls={isToggle ? shell.drawerId : undefined}
      onPress={() => {
        onAction?.();
        if (isToggle) shell.setSidebarOpen(!shell.isSidebarOpen);
      }}
    >
      {content}
    </Button>
  );
}

/** The bar at the bottom of a phone: three to five places, one of them current. */
export function MobileBar({ "aria-label": ariaLabel, items }: MobileBarProps) {
  if (items.length < fewestItems || items.length > mostItems) {
    devWarnOnce(
      "mobile-bar-items",
      `@vps/ui: MobileBar is made for ${fewestItems} to ${mostItems} items.`,
    );
  }
  return (
    <nav className="vps-mobile-bar" aria-label={ariaLabel}>
      <ul className="vps-mobile-bar__list">
        {items.map((item) => (
          <li key={item.id} className="vps-mobile-bar__entry">
            <Item {...item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
