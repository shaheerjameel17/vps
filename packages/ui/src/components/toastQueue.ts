// The toast queue's own API (Linear ADR-013 §3, ENG-006 §6, §8, §19.7; PLT-82, PLT-84). React
// Aria's queue is still marked UNSTABLE, so no caller sees it: callers get `add`, `close` and
// `clear`. The queue itself is made in Toast.tsx, which keeps React Aria's part to itself, so
// no declaration of the package names it.
import { resolvedThemes } from "../tokens/generated/tokens";
import { calloutToneWords, type CalloutTone } from "./calloutTone";
import type { CalloutAction } from "./InlineAlert";

/** How many toasts show at once. Older ones wait and return as these leave. */
export const defaultToastMaxVisible = 3;

/** Milliseconds before a toast leaves by itself: the toast.timeout token. */
export const toastTimeout = Number.parseFloat(resolvedThemes.light["toast.timeout"]);

export interface ToastOptions {
  tone?: CalloutTone;
  /** What happened, in a few words: "Task archived". */
  title: string;
  description?: string;
  /** One thing to do about it, such as Undo. The toast closes once it is done. */
  action?: CalloutAction;
  /** Runs when the toast leaves, however it leaves, except by `clear`. */
  onDismiss?: () => void;
}

export interface ToastQueue {
  /** Shows a toast, or queues it, and returns the key that closes it. */
  add(toast: ToastOptions): string;
  close(key: string): void;
  clear(): void;
}

export type ToastContent = Omit<ToastOptions, "tone" | "onDismiss"> & {
  tone: CalloutTone;
};

export interface ToastAnnouncement {
  key: string;
  message: string;
}

/**
 * A danger toast and a toast with an action stay until someone closes them: one reports a
 * failure and the other offers something that must not time out.
 */
export function toastStays({ tone, action }: Pick<ToastContent, "tone" | "action">) {
  return tone === "danger" || action !== undefined;
}

const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** What a screen reader hears when a toast arrives. */
export function toastAnnouncement({ tone, title, description, action }: ToastContent) {
  return [
    `${calloutToneWords[tone]}: ${sentence(title)}`,
    description ? sentence(description) : "",
    action ? `Action: ${sentence(action.label)}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
