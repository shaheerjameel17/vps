// Breadcrumb navigation (Linear ENG-006 §13.4, §14.4, §19.5, §19.7; ADR-013; PLT-50, PLT-94).
// Used by PageHeader and PeekPanel to show the ancestor trail with `aria-current="page"` on
// the final item. Logical properties only so RTL mirrors automatically.
import {
  Breadcrumb as AriaBreadcrumb,
  Breadcrumbs as AriaBreadcrumbs,
  Link,
} from "react-aria-components";
import { ChevronRight, Icon } from "../icons";
import type { Key } from "../types";

export interface BreadcrumbItem {
  /** Optional stable key for the item. */
  id?: Key;
  /** Visible text of the crumb. */
  label: string;
  /** Destination for ancestor crumbs. The last item is the current page and needs none. */
  href?: string;
  /** Runs when an ancestor crumb is activated without navigating via `href`. */
  onAction?: () => void;
}

export type BreadcrumbCurrentKind = "page" | "location";

export interface BreadcrumbProps {
  /** Ancestors first, the current page last. */
  items: readonly BreadcrumbItem[];
  /** Accessible name of the breadcrumb `nav` landmark. */
  label?: string;
  /** How the final crumb's `aria-current` is marked: `"page"` (default) or `"location"` (peek). */
  currentKind?: BreadcrumbCurrentKind;
  /** Optional layout class applied to the outer `<nav>`. */
  className?: string;
}

/** Accessible breadcrumb trail marking the final item as the current page or location. */
export function Breadcrumb({
  items,
  label = "Breadcrumb",
  currentKind = "page",
  className,
}: BreadcrumbProps) {
  return (
    <nav
      className={className ? `vps-breadcrumb ${className}` : "vps-breadcrumb"}
      aria-label={label}
    >
      <AriaBreadcrumbs className="vps-breadcrumb__list">
        {items.map((item, index) => (
          <AriaBreadcrumb
            key={item.id ?? `${index}-${item.label}`}
            className="vps-breadcrumb__item"
          >
            {({ isCurrent }) => (
              <>
                <Link
                  className="vps-breadcrumb__link"
                  href={isCurrent ? undefined : item.href}
                  onPress={
                    isCurrent || !item.onAction ? undefined : () => item.onAction?.()
                  }
                  aria-current={isCurrent ? currentKind : undefined}
                >
                  <span className="vps-breadcrumb__text" title={item.label}>
                    {item.label}
                  </span>
                </Link>
                {isCurrent ? null : (
                  <span className="vps-breadcrumb__separator" aria-hidden="true">
                    <Icon icon={ChevronRight} size="sm" color="inherit" />
                  </span>
                )}
              </>
            )}
          </AriaBreadcrumb>
        ))}
      </AriaBreadcrumbs>
    </nav>
  );
}
