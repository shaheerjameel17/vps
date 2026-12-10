// Banner (Linear ENG-006 §6, §8, §13.3; PLT-82): a full-width tinted strip at the top of a
// page or panel, with one action and an optional dismiss. A danger banner cannot be
// dismissed unless the caller says it can.
import type { ReactNode } from "react";
import { X } from "../icons";
import "./Banner.css";
import { Button, IconButton } from "./Button";
import "./callout.css";
import {
  CalloutIcon,
  CalloutToneWord,
  calloutRole,
  defaultCalloutTone,
  type CalloutRaisedBy,
  type CalloutTone,
} from "./calloutTone";
import type { CalloutAction } from "./InlineAlert";
import type { Platform } from "./shortcut";

export interface BannerProps {
  tone?: CalloutTone;
  /** The message: one or two sentences. */
  description: ReactNode;
  action?: CalloutAction;
  /** Draws the dismiss button. The caller takes the banner away. */
  onDismiss?: () => void;
  /** Lets a danger banner be dismissed, or stops another tone from being. */
  isDismissable?: boolean;
  /** How it got on screen, which decides how it is announced. */
  raisedBy?: CalloutRaisedBy;
  /** Overrides the detected platform in the dismiss button's tooltip, for docs and tests. */
  platform?: Platform;
}

export function Banner({
  tone = defaultCalloutTone,
  description,
  action,
  onDismiss,
  isDismissable = tone !== "danger",
  raisedBy = "page",
  platform,
}: BannerProps) {
  return (
    <div
      className="vps-callout vps-banner"
      data-tone={tone}
      role={calloutRole(tone, raisedBy)}
    >
      <CalloutIcon tone={tone} />
      <div className="vps-banner__content">
        <div className="vps-banner__message">
          <CalloutToneWord tone={tone} />
          {description}
        </div>
        {action ? (
          <Button size="sm" onPress={action.onAction}>
            {action.label}
          </Button>
        ) : null}
      </div>
      {onDismiss && isDismissable ? (
        <IconButton
          icon={X}
          label="Dismiss"
          platform={platform}
          onPress={onDismiss}
          variant="ghost"
          size="sm"
        />
      ) : null}
    </div>
  );
}
