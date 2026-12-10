// What Empty state and Error state share (Linear ENG-006 §4, §5, §6; PLT-83): an icon, a
// title and a line of text, centred, in a page size or an inline size.
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "../icons";
import "./StateBlock.css";

export const stateSizes = ["page", "inline"] as const;
/** `page` is centred in a content area; `inline` sits in a panel, list or table body. */
export type StateSize = (typeof stateSizes)[number];

export type StateHeadingLevel = 2 | 3 | 4;

export function StateIcon({ icon }: { icon: LucideIcon }) {
  return (
    <span className="vps-state__icon">
      <Icon icon={icon} size="lg" color="inherit" />
    </span>
  );
}

/**
 * The title and the line under it. A page state's title is a heading, so that it can be
 * navigated to; an inline one is text unless a level is given.
 */
export function StateText({
  size,
  headingLevel,
  title,
  children,
}: {
  size: StateSize;
  headingLevel?: StateHeadingLevel;
  title: ReactNode;
  children?: ReactNode;
}) {
  const level = headingLevel ?? (size === "page" ? 2 : undefined);
  const Title = level ? (`h${level}` as const) : "span";
  return (
    <>
      <Title className="vps-state__title">{title}</Title>
      {children ? <p className="vps-state__text">{children}</p> : null}
    </>
  );
}
