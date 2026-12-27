// Empty state (Linear ENG-006 §4, §5, §6, §7, §13.3; ADR-013; PLT-83): an icon, a title, one
// line of text, and optionally one action and one link.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Link } from "react-aria-components";
import type { HeadingLevel } from "../types";
import { Button, type ButtonVariant } from "./Button";
import { StateIcon, StateText, type StateSize } from "./StateBlock";

export interface EmptyStateAction {
  label: string;
  onAction: () => void;
  /**
   * `primary` on a page and `secondary` inline, unless set: the accent is for the single
   * primary action of a view (ENG-006 §13.3).
   */
  variant?: ButtonVariant;
}

export interface EmptyStateLink {
  label: string;
  href: string;
}

export interface EmptyStateProps {
  /** An icon from the Vulto Lucide set. It is decorative. */
  icon: RegistryIcon;
  title: ReactNode;
  /** One line: what will be here, or why nothing is. */
  description: ReactNode;
  action?: EmptyStateAction;
  /** A quieter second way on, such as help. */
  link?: EmptyStateLink;
  size?: StateSize;
  /**
   * The title's heading level. A page state is 2 unless set; an inline one is text. Use 1 when
   * the state is all the page shows, so that the page still has its main heading (PLT-173).
   */
  headingLevel?: 1 | HeadingLevel;
}

/** Placeholder block shown when a view or collection has no items. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  link,
  size = "page",
  headingLevel,
}: EmptyStateProps) {
  return (
    <div className="vps-state vps-empty-state" data-size={size}>
      <StateIcon icon={icon} />
      <StateText size={size} headingLevel={headingLevel} title={title}>
        {description}
      </StateText>
      {action || link ? (
        <div className="vps-state__actions">
          {action ? (
            <Button
              variant={action.variant ?? (size === "page" ? "primary" : "secondary")}
              size={size === "page" ? "md" : "sm"}
              onPress={action.onAction}
            >
              {action.label}
            </Button>
          ) : null}
          {link ? (
            <Link className="vps-empty-state__link" href={link.href}>
              {link.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
