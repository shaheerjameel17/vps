// Error state (Linear ENG-006 §6, §7, §8; ADR-013; PLT-83; the role rule of PLT-82): an
// icon, a title, a message, Retry, and optionally the technical text behind a disclosure.
//
// It interrupts (role="alert") only when the error answers something the person did: an
// action, or their own Retry failing. Otherwise it has no live role.
//
// Focus (§8): keep this mounted while the retry runs, with `isPending`. If it fails, focus is
// still on Retry. If it succeeds and this goes away, focus moves to `focusAfterRetryRef`.
import type { RegistryIcon } from "../icons/Icon";
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Button as AriaButton, Disclosure, DisclosurePanel } from "react-aria-components";
import { ChevronRight, Icon } from "../icons";
import type { HeadingLevel } from "../types";
import { Button } from "./Button";
import { CalloutToneWord, calloutIcons, type CalloutRaisedBy } from "./calloutTone";
import { StateIcon, StateText, type StateSize } from "./StateBlock";

export const defaultRetryLabel = "Retry";
export const defaultDetailsLabel = "Technical details";

export interface ErrorStateProps {
  title: ReactNode;
  /** What went wrong and what to do, in words the person can act on. */
  description: ReactNode;
  onRetry: () => void;
  /** The retry is running: the button shows a spinner and keeps focus. */
  isPending?: boolean;
  /** Where focus goes when this goes away after the person's retry: the reloaded content. */
  focusAfterRetryRef?: RefObject<HTMLElement | null>;
  /** Technical text, such as an error code. Never anything private. Closed at first. */
  details?: string;
  icon?: RegistryIcon;
  size?: StateSize;
  /**
   * The title's heading level. A page state is 2 unless set; an inline one is text. Use 1 when
   * the state is all the page shows, so that the page still has its main heading (PLT-173).
   */
  headingLevel?: 1 | HeadingLevel;
  /** How the error got on screen, which decides whether it is announced. */
  raisedBy?: CalloutRaisedBy;
  retryLabel?: string;
  detailsLabel?: string;
}

/** Error feedback block with optional retry action and expandable details. */
export function ErrorState({
  title,
  description,
  onRetry,
  isPending = false,
  focusAfterRetryRef,
  details,
  icon = calloutIcons.danger,
  size = "page",
  headingLevel,
  raisedBy = "page",
  retryLabel = defaultRetryLabel,
  detailsLabel = defaultDetailsLabel,
}: ErrorStateProps) {
  // Whether the person has pressed Retry, and how many of those retries have failed: one
  // that ends while the error is still here has failed.
  const [retried, setRetried] = useState(false);
  const [wasPending, setWasPending] = useState(isPending);
  const [failures, setFailures] = useState(0);
  if (wasPending !== isPending) {
    setWasPending(isPending);
    if (!isPending && retried) setFailures(failures + 1);
  }

  const root = useRef<HTMLDivElement>(null);
  // Read as this goes away, while its focused button is still in the document. The press is
  // noted in a ref too, because a retry that succeeds at once never redraws this.
  const pressed = useRef(false);
  const target = useRef(focusAfterRetryRef);
  useLayoutEffect(() => {
    target.current = focusAfterRetryRef;
  });
  useLayoutEffect(() => {
    const element = root.current;
    return () => {
      const after = target.current;
      if (!pressed.current || !after || !element?.contains(document.activeElement))
        return;
      // The content that replaces this is attached after this runs, so wait for it.
      queueMicrotask(() => {
        const content = after.current;
        if (!content) return;
        // A list's wrapper or a heading cannot take focus until it is told it may.
        if (!content.hasAttribute("tabindex") && content.tabIndex < 0) {
          content.setAttribute("tabindex", "-1");
        }
        content.focus();
      });
    };
  }, []);

  const announced = raisedBy === "action" || failures > 0;
  return (
    <div
      ref={root}
      className="vps-state vps-error-state"
      data-size={size}
      data-tone="danger"
    >
      <StateIcon icon={icon} />
      {/* A new element after each failed retry, so that the same words are said again. */}
      <div
        className="vps-error-state__message"
        key={failures}
        role={announced ? "alert" : undefined}
      >
        <StateText
          size={size}
          headingLevel={headingLevel}
          title={
            <>
              <CalloutToneWord tone="danger" />
              {title}
            </>
          }
        >
          {description}
        </StateText>
      </div>
      <div className="vps-state__actions">
        <Button
          size={size === "page" ? "md" : "sm"}
          isPending={isPending}
          pendingLabel="Retrying"
          onPress={() => {
            pressed.current = true;
            setRetried(true);
            onRetry();
          }}
        >
          {retryLabel}
        </Button>
      </div>
      {details ? (
        <Disclosure className="vps-error-state__details">
          <AriaButton slot="trigger" className="vps-error-state__trigger">
            <Icon icon={ChevronRight} size="sm" color="inherit" />
            {detailsLabel}
          </AriaButton>
          <DisclosurePanel className="vps-error-state__panel">
            <pre className="vps-error-state__code">{details}</pre>
          </DisclosurePanel>
        </Disclosure>
      ) : null}
    </div>
  );
}
