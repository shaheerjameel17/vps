// The toast queue behind our own API (Linear ADR-013 §3, ENG-006 §6, §8; PLT-82). React
// Aria's queue is still marked UNSTABLE, so no caller sees it: callers get `add`, `close`
// and `clear`, and ToastRegion reads the rest from here, which the package does not export.
import { UNSTABLE_ToastQueue as AriaToastQueue } from "react-aria-components";
import { resolvedThemes } from "../tokens/generated/tokens";
import { calloutToneWords, defaultCalloutTone, type CalloutTone } from "./calloutTone";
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
  onClose?: () => void;
}

export interface ToastQueue {
  /** Shows a toast, or queues it, and returns the key that closes it. */
  add(toast: ToastOptions): string;
  close(key: string): void;
  clear(): void;
}

export type ToastContent = Omit<ToastOptions, "tone" | "onClose"> & { tone: CalloutTone };

export interface ToastAnnouncement {
  key: string;
  message: string;
}

export interface ToastInternals {
  aria: AriaToastQueue<ToastContent>;
  /** What is still to be heard: one entry for each toast that has not left. */
  announcements: () => readonly ToastAnnouncement[];
  subscribe: (onChange: () => void) => () => void;
}

const internals = new WeakMap<ToastQueue, ToastInternals>();

export function internalsOf(queue: ToastQueue): ToastInternals {
  const found = internals.get(queue);
  if (!found) throw new Error("Make the queue with createToastQueue.");
  return found;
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

export function createToastQueue({
  maxVisible = defaultToastMaxVisible,
}: { maxVisible?: number } = {}): ToastQueue {
  const aria = new AriaToastQueue<ToastContent>({ maxVisibleToasts: maxVisible });
  const listeners = new Set<() => void>();
  let announcements: readonly ToastAnnouncement[] = [];
  const announce = (next: readonly ToastAnnouncement[]) => {
    announcements = next;
    for (const listener of listeners) listener();
  };

  const queue: ToastQueue = {
    add({ tone = defaultCalloutTone, onClose, ...rest }) {
      const content = { tone, ...rest };
      const key: string = aria.add(content, {
        timeout: toastStays(content) ? undefined : toastTimeout,
        onClose: () => {
          announce(announcements.filter((entry) => entry.key !== key));
          onClose?.();
        },
      });
      announce([...announcements, { key, message: toastAnnouncement(content) }]);
      return key;
    },
    close: (key) => aria.close(key),
    clear() {
      aria.clear();
      announce([]);
    },
  };
  internals.set(queue, {
    aria,
    announcements: () => announcements,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
  });
  return queue;
}
