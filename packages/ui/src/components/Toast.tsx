// Toast (Linear ENG-006 §6, §8, §13.3; ADR-013; PLT-82): a tinted callout that appears over
// the page without taking focus. React Aria Components gives the region landmark (F6), the
// focus handling and the pause while hovered or focused; its toast parts are UNSTABLE, so
// they stay in this file, which exports none of them (ENG-006 §19.7). The announcement is
// ours, because ENG-006 §8 asks for a polite one.
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import {
  Text,
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastQueue as AriaToastQueue,
  UNSTABLE_ToastRegion as AriaToastRegion,
  type QueuedToast,
  VisuallyHidden,
} from "react-aria-components";
import { X } from "../icons";
import { Button, IconButton } from "./Button";
import "./callout.css";
import {
  CalloutIcon,
  CalloutToneWord,
  defaultCalloutTone,
  type CalloutTone,
} from "./calloutTone";
import type { CalloutAction } from "./InlineAlert";
import { AboveModals } from "./modalLayer";
import type { Platform } from "./shortcut";
import "./Toast.css";
import {
  defaultToastMaxVisible,
  toastAnnouncement,
  toastStays,
  toastTimeout,
  type ToastAnnouncement,
  type ToastContent,
  type ToastQueue,
} from "./toastQueue";

/** What ToastRegion reads from a queue. It never leaves this file. */
interface ToastInternals {
  aria: AriaToastQueue<ToastContent>;
  /** What is still to be heard: one entry for each toast that has not left. */
  announcements: () => readonly ToastAnnouncement[];
  subscribe: (onChange: () => void) => () => void;
}

const internals = new WeakMap<ToastQueue, ToastInternals>();

function internalsOf(queue: ToastQueue): ToastInternals {
  const found = internals.get(queue);
  if (!found) throw new Error("Make the queue with createToastQueue.");
  return found;
}

/** A queue for one ToastRegion. Make it once, outside any component. */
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
    add({ tone = defaultCalloutTone, onDismiss, ...rest }) {
      const content = { tone, ...rest };
      const key: string = aria.add(content, {
        timeout: toastStays(content) ? undefined : toastTimeout,
        onClose: () => {
          announce(announcements.filter((entry) => entry.key !== key));
          onDismiss?.();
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

interface BodyProps {
  tone: CalloutTone;
  title: ReactNode;
  description?: ReactNode;
  action?: CalloutAction;
  onDismiss: () => void;
  platform?: Platform;
}

/** The icon, the words, the action and the close button. */
function Body({ tone, title, description, action, onDismiss, platform }: BodyProps) {
  return (
    <>
      <CalloutIcon tone={tone} />
      <div className="vps-toast__content">
        <div>
          <Text slot="title" className="vps-callout__title">
            <CalloutToneWord tone={tone} />
            {title}
          </Text>
          {description ? (
            <Text slot="description" className="vps-callout__body">
              {description}
            </Text>
          ) : null}
        </div>
        {action ? (
          <div>
            <Button size="sm" onPress={action.onAction}>
              {action.label}
            </Button>
          </div>
        ) : null}
      </div>
      <IconButton
        icon={X}
        label="Close"
        platform={platform}
        onPress={onDismiss}
        variant="ghost"
        size="sm"
      />
    </>
  );
}

function Item({
  toast,
  queue,
  platform,
}: {
  toast: QueuedToast<ToastContent>;
  queue: ToastQueue;
  platform?: Platform;
}) {
  const { tone, title, description, action } = toast.content;
  const element = useRef<HTMLDivElement>(null);

  // React Aria starts a new toast's clock even while the region is held by the pointer or
  // focus, and only stops it when either next moves. This runs after that start.
  useEffect(() => {
    const region = element.current?.closest(".vps-toast-region");
    if (region?.matches(":hover") || region?.contains(document.activeElement)) {
      toast.timer?.pause();
    }
  }, [toast]);

  return (
    <AriaToast
      ref={element}
      toast={toast}
      className="vps-callout vps-toast"
      data-tone={tone}
    >
      <Body
        tone={tone}
        title={title}
        description={description}
        action={
          action && {
            label: action.label,
            onAction: () => {
              action.onAction();
              queue.close(toast.key);
            },
          }
        }
        onDismiss={() => queue.close(toast.key)}
        platform={platform}
      />
    </AriaToast>
  );
}

/**
 * A polite live region that is on the page before any toast, so that each one is heard as it
 * arrives. It is marked as an announcer, which React Aria leaves audible under a modal.
 */
function Announcer({ queue }: { queue: ToastQueue }) {
  const { announcements, subscribe } = internalsOf(queue);
  const entries = useSyncExternalStore(subscribe, announcements, announcements);
  return (
    <VisuallyHidden>
      <div
        className="vps-toast-announcer"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        data-live-announcer="true"
      >
        {entries.map((entry) => (
          <div key={entry.key}>{entry.message}</div>
        ))}
      </div>
    </VisuallyHidden>
  );
}

export interface ToastRegionProps {
  /** The queue made by createToastQueue. */
  queue: ToastQueue;
  /** Overrides the detected platform in the close button's tooltip, for docs and tests. */
  platform?: Platform;
}

/**
 * Where toasts appear: once, near the root of the app. It is drawn in the body, above modals,
 * and stays usable while one is open. F6 moves to it; closing its last toast moves focus back.
 */
export function ToastRegion({ queue, platform }: ToastRegionProps) {
  return (
    <>
      <Announcer queue={queue} />
      <AboveModals>
        <AriaToastRegion queue={internalsOf(queue).aria} className="vps-toast-region">
          {({ toast }) => <Item toast={toast} queue={queue} platform={platform} />}
        </AriaToastRegion>
      </AboveModals>
    </>
  );
}

export interface ToastSurfaceProps extends Omit<BodyProps, "tone" | "onDismiss"> {
  tone?: CalloutTone;
  onDismiss?: () => void;
}

/** One toast in the page instead of over it, so that docs and tests can show every state. */
export function ToastSurface({
  tone = defaultCalloutTone,
  onDismiss = () => {},
  ...body
}: ToastSurfaceProps) {
  return (
    <div className="vps-callout vps-toast" data-tone={tone} data-static="">
      <Body {...body} tone={tone} onDismiss={onDismiss} />
    </div>
  );
}
