// No permission state (Linear ENG-006 §7, §8, §13.3, §19.7, §20.3, §20.4; PRD-008; ADR-013;
// PLT-108): the fourth of the four states. Static content announced once via the persistent
// announcer when it appears: an icon, a title (what cannot be seen), a description (who to
// ask), and optionally one action (such as "Request access") and one link. No retry button.
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { Link } from "react-aria-components";
import { Lock } from "../icons";
import type { HeadingLevel } from "../types";
import { Announcement } from "./Announcement";
import { Button, type ButtonVariant } from "./Button";
import { StateIcon, StateText, type StateSize } from "./StateBlock";

export interface NoPermissionStateAction {
  label: string;
  onAction: () => void;
  /**
   * `primary` on a page and `secondary` inline, unless set: the accent is for the single
   * primary action of a view (ENG-006 §13.3).
   */
  variant?: ButtonVariant;
}

export interface NoPermissionStateLink {
  label: string;
  href: string;
}

export interface NoPermissionStateProps {
  /** An icon from the Vulto Lucide set. Defaults to `Lock`. Decorative. */
  icon?: RegistryIcon;
  /** What the person cannot see. */
  title: ReactNode;
  /** Who can grant access, or why the view is restricted. */
  description: ReactNode;
  /** Optional primary action, such as "Request access". */
  action?: NoPermissionStateAction;
  /** A quieter second way on, such as permissions documentation. */
  link?: NoPermissionStateLink;
  size?: StateSize;
  /**
   * The title's heading level. A page state is 2 unless set; an inline one is text. Use 1 when
   * the state is all the page shows, so that the page still has its main heading (PLT-173).
   */
  headingLevel?: 1 | HeadingLevel;
}

function announcementMessage(title: ReactNode, description: ReactNode): string {
  return [title, description]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .map((part) => part.trim().replace(/\.+$/, ""))
    .join(". ");
}

/** Access-denied state block with optional recovery action and polite announcement. */
export function NoPermissionState({
  icon = Lock,
  title,
  description,
  action,
  link,
  size = "page",
  headingLevel,
}: NoPermissionStateProps) {
  const announcement = announcementMessage(title, description);
  return (
    <div className="vps-state vps-no-permission-state" data-size={size}>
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
            <Link className="vps-no-permission-state__link" href={link.href}>
              {link.label}
            </Link>
          ) : null}
        </div>
      ) : null}
      {announcement ? <Announcement text={announcement} /> : null}
    </div>
  );
}
