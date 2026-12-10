// Inline alert (Linear ENG-006 §6, §8, §13.3; PLT-82): a tinted callout in the content, with
// an optional title, body, action and dismiss. It is static, so it needs no React Aria of
// its own (ADR-013 §3.4); its buttons are the Vulto ones.
import type { ReactNode } from "react";
import { X } from "../icons";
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
import "./InlineAlert.css";
import type { Platform } from "./shortcut";

export interface CalloutAction {
  label: string;
  onAction: () => void;
}

export interface InlineAlertProps {
  tone?: CalloutTone;
  /** A short heading. Give a title, a description or both. */
  title?: ReactNode;
  /** The body text: what happened, or what to do. */
  description?: ReactNode;
  /** One thing to do about it. */
  action?: CalloutAction;
  /** Draws the dismiss button. The caller takes the alert away. */
  onDismiss?: () => void;
  /** How it got on screen, which decides how it is announced. */
  raisedBy?: CalloutRaisedBy;
  /** Overrides the detected platform in the dismiss button's tooltip, for docs and tests. */
  platform?: Platform;
}

export function InlineAlert({
  tone = defaultCalloutTone,
  title,
  description,
  action,
  onDismiss,
  raisedBy = "page",
  platform,
}: InlineAlertProps) {
  return (
    <div
      className="vps-callout vps-inline-alert"
      data-tone={tone}
      role={calloutRole(tone, raisedBy)}
    >
      <CalloutIcon tone={tone} />
      <div className="vps-inline-alert__content">
        <div>
          <CalloutToneWord tone={tone} />
          {title ? <span className="vps-callout__title">{title}</span> : null}
          {description ? <div className="vps-callout__body">{description}</div> : null}
        </div>
        {action ? (
          <div>
            <Button size="sm" onPress={action.onAction}>
              {action.label}
            </Button>
          </div>
        ) : null}
      </div>
      {onDismiss ? (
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
