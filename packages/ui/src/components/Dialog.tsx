// Dialog and Confirm dialog (Linear ENG-006 §5, §6, §7, §8, §14.3, §16; ADR-013; PLT-81). A
// modal over a scrim: a title, an optional description, a body that scrolls and a row of
// actions. React Aria Components gives the behaviour (focus trap, Escape, press on the
// scrim, scroll lock, focus back to where it came from); the look and the anatomy are ours.
//
// The Confirm dialog is the destructive variant: an alertdialog with Cancel focused first. A
// press on the scrim does nothing to it, and Escape means Cancel, never the action.
import { useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { X } from "../icons";
import { Button, IconButton } from "./Button";
import "./Dialog.css";
import { ModalLayer } from "./modalLayer";
import type { Platform } from "./shortcut";
import { useIsScrollable } from "./useIsScrollable";

/** The size.overlay.dialog-* tokens (§5): confirmations, the default, and with a preview. */
export const dialogSizes = ["sm", "md", "lg"] as const;
export type DialogSize = (typeof dialogSizes)[number];
export const defaultDialogSize: DialogSize = "md";

/** The title is a level 2 heading: the page behind keeps the only level 1. */
const titleLevel = 2;

/** What a body or footer function gets: a way to close the dialog. */
export type DialogRender = (close: () => void) => ReactNode;

interface DialogStateProps {
  /**
   * One Vulto button or icon button, which opens the dialog and gets focus back. Without it,
   * control the dialog with `isOpen`.
   */
  trigger?: ReactElement;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

interface FrameProps {
  title: string;
  description?: string;
  descriptionId?: string;
  /** Draws the close button in the header. */
  onDismiss?: () => void;
  footer?: ReactNode;
  children?: ReactNode;
  platform?: Platform;
}

/** The panel's three parts: header, body and actions. */
function Frame({
  title,
  description,
  descriptionId,
  onDismiss,
  footer,
  children,
  platform,
}: FrameProps) {
  const body = useRef<HTMLDivElement>(null);
  const scrolls = useIsScrollable(body);
  const hasBody = children !== undefined && children !== null && children !== false;
  return (
    <div className="vps-dialog__frame" data-scrolls={scrolls || undefined}>
      <div className="vps-dialog__header">
        <div className="vps-dialog__headings">
          <Heading slot="title" level={titleLevel} className="vps-dialog__title">
            {title}
          </Heading>
          {description ? (
            <p id={descriptionId} className="vps-dialog__description">
              {description}
            </p>
          ) : null}
        </div>
        {onDismiss ? (
          <IconButton
            icon={X}
            label="Close"
            shortcut="Esc"
            platform={platform}
            onPress={onDismiss}
            variant="ghost"
            size="sm"
          />
        ) : null}
      </div>
      <div
        ref={body}
        className="vps-dialog__body"
        data-empty={hasBody ? undefined : true}
        // A body that scrolls and may hold nothing to focus has to be a tab stop (§8).
        {...(scrolls
          ? { role: "group", "aria-label": `${title}, content`, tabIndex: 0 }
          : {})}
      >
        {children}
      </div>
      {footer ? <div className="vps-dialog__footer">{footer}</div> : null}
    </div>
  );
}

interface ShellProps extends DialogStateProps {
  role: "dialog" | "alertdialog";
  size: DialogSize;
  isDismissable: boolean;
  isKeyboardDismissDisabled?: boolean;
  descriptionId?: string;
  children: DialogRender;
}

/** The scrim, the panel and the dialog inside it, with or without a trigger. */
function Shell({
  trigger,
  isOpen,
  defaultOpen,
  onOpenChange,
  role,
  size,
  isDismissable,
  isKeyboardDismissDisabled,
  descriptionId,
  children,
}: ShellProps) {
  // With a trigger, React Aria's DialogTrigger holds the open state; without, the overlay.
  const state = { isOpen, defaultOpen, onOpenChange };
  const overlay = (
    <ModalOverlay
      {...(trigger ? {} : state)}
      isDismissable={isDismissable}
      isKeyboardDismissDisabled={isKeyboardDismissDisabled}
      className="vps-dialog__overlay"
    >
      {/* data-ismodal is what isAnotherModalOpen reads; React Aria does not write it. */}
      <Modal className="vps-dialog" data-size={size} data-ismodal="true">
        <ModalLayer>
          <AriaDialog
            role={role}
            aria-describedby={descriptionId}
            className="vps-dialog__content"
          >
            {({ close }) => <>{children(close)}</>}
          </AriaDialog>
        </ModalLayer>
      </Modal>
    </ModalOverlay>
  );
  return trigger ? (
    <DialogTrigger {...state}>
      {trigger}
      {overlay}
    </DialogTrigger>
  ) : (
    overlay
  );
}

export interface DialogProps extends DialogStateProps {
  /** The heading, and the dialog's accessible name. */
  title: string;
  /** A sentence under the title, read with the dialog's name. */
  description?: string;
  size?: DialogSize;
  /** The body, which scrolls when the window is too short for it. */
  children?: ReactNode | DialogRender;
  /** The actions, at the end of the panel: Buttons, with the primary one last. */
  footer?: ReactNode | DialogRender;
  /** Overrides the detected platform in the close button's tooltip, for docs and tests. */
  platform?: Platform;
}

/**
 * A modal dialog. Escape, the close button and a press on the scrim close it; focus stays
 * inside while it is open and goes back to where it came from.
 */
export function Dialog({
  title,
  description,
  size = defaultDialogSize,
  children,
  footer,
  platform,
  ...state
}: DialogProps) {
  const descriptionId = useId();
  return (
    <Shell
      {...state}
      role="dialog"
      size={size}
      isDismissable
      descriptionId={description ? descriptionId : undefined}
    >
      {(close) => (
        <Frame
          title={title}
          description={description}
          descriptionId={descriptionId}
          onDismiss={close}
          footer={typeof footer === "function" ? footer(close) : footer}
          platform={platform}
        >
          {typeof children === "function" ? children(close) : children}
        </Frame>
      )}
    </Shell>
  );
}

export interface ConfirmDialogProps extends DialogStateProps {
  /** The question: "Delete project?". */
  title: string;
  /** What happens if the person goes ahead. */
  description: string;
  /** The danger button's label, which names the action: "Delete project". */
  actionLabel: string;
  cancelLabel?: string;
  /**
   * The destructive action. The dialog closes when it is done. While a returned promise is
   * pending the button shows that it is busy and the dialog cannot be left; if the promise
   * rejects, the dialog stays open and the error is the caller's.
   */
  onAction: () => unknown;
  /** Anything more to show under the description, such as an error. */
  children?: ReactNode;
}

function ConfirmActions({
  actionLabel,
  cancelLabel,
  onAction,
  isPending,
  onPendingChange,
  close,
}: {
  actionLabel: string;
  cancelLabel: string;
  onAction: ConfirmDialogProps["onAction"];
  isPending: boolean;
  onPendingChange: (isPending: boolean) => void;
  close: () => void;
}) {
  const act = async () => {
    const result = onAction();
    // Only an action that takes time shows as busy, and is announced as busy.
    if (result instanceof Promise) {
      onPendingChange(true);
      try {
        await result;
      } finally {
        onPendingChange(false);
      }
    }
    close();
  };
  return (
    <>
      <Button autoFocus onPress={close} isDisabled={isPending}>
        {cancelLabel}
      </Button>
      <Button
        variant="danger"
        isPending={isPending}
        onPress={() => {
          void act();
        }}
      >
        {actionLabel}
      </Button>
    </>
  );
}

/** The destructive confirm: an `alertdialog` with a danger action and Cancel focused first. */
export function ConfirmDialog({
  title,
  description,
  actionLabel,
  cancelLabel = "Cancel",
  onAction,
  children,
  ...state
}: ConfirmDialogProps) {
  const descriptionId = useId();
  const [isPending, setPending] = useState(false);
  return (
    <Shell
      {...state}
      role="alertdialog"
      size="sm"
      isDismissable={false}
      isKeyboardDismissDisabled={isPending}
      descriptionId={descriptionId}
    >
      {(close) => (
        <Frame
          title={title}
          description={description}
          descriptionId={descriptionId}
          footer={
            <ConfirmActions
              actionLabel={actionLabel}
              cancelLabel={cancelLabel}
              onAction={onAction}
              isPending={isPending}
              onPendingChange={setPending}
              close={close}
            />
          }
        >
          {children}
        </Frame>
      )}
    </Shell>
  );
}

export interface DialogSurfaceProps extends Omit<FrameProps, "descriptionId"> {
  size?: DialogSize;
}

/**
 * The same panel in the page instead of over a scrim, so that docs and tests can show every
 * size and part without opening anything (ENG-006 §6: `composed`, the panel only).
 */
export function DialogSurface({
  size = defaultDialogSize,
  ...frame
}: DialogSurfaceProps) {
  return (
    <div
      className="vps-dialog"
      data-size={size}
      data-static=""
      role="group"
      aria-label={frame.title}
    >
      <div className="vps-dialog__content">
        <Frame {...frame} />
      </div>
    </div>
  );
}
