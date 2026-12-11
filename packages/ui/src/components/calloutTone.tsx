// What Inline alert, Banner and Toast share (Linear ENG-006 §6, §8, §13.3; PLT-82): the four
// tones, an icon and a word for each, and when a callout is announced. Colour is never the
// only signal: every tone has its own icon, and a hidden word for screen readers.
import type { RegistryIcon } from "../icons/Icon";
import { VisuallyHidden } from "react-aria-components";
import { CircleCheck, CircleX, Icon, Info, TriangleAlert } from "../icons";

export const calloutTones = ["info", "success", "warning", "danger"] as const;
export type CalloutTone = (typeof calloutTones)[number];

export const defaultCalloutTone: CalloutTone = "info";

export const calloutIcons: Record<CalloutTone, RegistryIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
};

/** What a screen reader hears before the title. */
export const calloutToneWords: Record<CalloutTone, string> = {
  info: "Information",
  success: "Success",
  warning: "Warning",
  danger: "Error",
};

/**
 * How a callout got on screen, which decides how it is announced:
 * `page` it was there when the page loaded, or is a lasting part of it;
 * `system` it appeared later by itself;
 * `action` it answers something the person has just done.
 */
export type CalloutRaisedBy = "page" | "system" | "action";

/**
 * Only a warning or danger that answers an action interrupts (`alert`). Anything else that
 * appears later is polite (`status`), and what the page came with has no role.
 */
export function calloutRole(
  tone: CalloutTone,
  raisedBy: CalloutRaisedBy,
): "alert" | "status" | undefined {
  if (raisedBy === "page") return undefined;
  const urgent = tone === "warning" || tone === "danger";
  return raisedBy === "action" && urgent ? "alert" : "status";
}

/** The tone's icon, which is decorative: the word beside it is what is read. */
export function CalloutIcon({ tone }: { tone: CalloutTone }) {
  return (
    <span className="vps-callout__icon">
      <Icon icon={calloutIcons[tone]} color="inherit" />
    </span>
  );
}

export function CalloutToneWord({ tone }: { tone: CalloutTone }) {
  return (
    <VisuallyHidden elementType="span">{`${calloutToneWords[tone]}: `}</VisuallyHidden>
  );
}
