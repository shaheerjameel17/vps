// Text link (Linear ENG-006 §8, §19.7, §22.5; ADR-013; PLT-152): a link that is text, in a
// sentence or on its own as a value. It takes an `href` and goes through VultoProvider's
// `navigate` (PLT-145). `Link` in this package is the chain icon, not a link.
import type { ReactNode } from "react";
import { Link as AriaLink, VisuallyHidden } from "react-aria-components";
import { ExternalLink, Icon } from "../icons";
import type { RouterOptions } from "../types";

export type TextLinkVariant = "inline" | "standalone";

export interface TextLinkProps {
  /** Where it goes: a path of the app, or a whole address with `isExternal`. */
  href: string;
  /** The link's text. It says where the link goes on its own: "Harbour audit". */
  children: ReactNode;
  /**
   * `inline`, in a sentence: underlined, so it is not told apart by colour alone.
   * `standalone`, a property value or an entry of a list: plain text, underlined on hover and
   * focus.
   */
  variant?: TextLinkVariant;
  /** Opens in a new tab, with an icon after the text, and tells the other site nothing. */
  isExternal?: boolean;
  /** With `isExternal`: what a screen reader hears after the text. */
  externalLabel?: string;
  /** Handed to `navigate` on `VultoProvider`. */
  routerOptions?: RouterOptions;
}

/** Text that goes to a page, in a sentence or as a value. */
export function TextLink({
  href,
  children,
  variant = "inline",
  isExternal = false,
  externalLabel = "opens in a new tab",
  routerOptions,
}: TextLinkProps) {
  return (
    <AriaLink
      className="vps-text-link"
      data-variant={variant}
      href={href}
      routerOptions={routerOptions as never}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : null)}
    >
      {children}
      {isExternal ? (
        <>
          <span className="vps-text-link__icon">
            <Icon icon={ExternalLink} size="sm" color="inherit" />
          </span>
          <VisuallyHidden>, {externalLabel}</VisuallyHidden>
        </>
      ) : null}
    </AriaLink>
  );
}
