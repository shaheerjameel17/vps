// Toast (Linear ENG-006 §6, §8, §13.3, §19.5; ADR-013; PLT-82; PLT-88, audit A-11): a tinted
// callout that appears over the page without taking focus. React Aria Components 1.23.0 gives
// the region landmark (F6), focus handling and pause while hovered or focused; its toast parts
// are still UNSTABLE, so they stay confined to this file, which exports none of them
// (ENG-006 §19.7). Announcements are derived from `visibleToasts` so queued toasts behind
// `maxVisible` are not announced until they become visible.
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
import {
  CalloutIcon,
  CalloutToneWord,
  defaultCalloutTone,
  type CalloutTone,
} from "./calloutTone";
import type { CalloutAction } from "./InlineAlert";
import { AboveModals } from "./modalLayer";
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

  const queue: ToastQueue = {
    add({ tone = defaultCalloutTone, onDismiss, ...rest }) {
      const content = { tone, ...rest };
      return aria.add(content, {
        timeout: toastStays(content) ? undefined : toastTimeout,
        onClose: onDismiss,
      });
    },
    close: (key) => aria.close(key),
    clear() {
      aria.clear();
    },
  };
  internals.set(queue, { aria });
  return queue;
}

interface BodyProps {
  tone: CalloutTone;
  title: ReactNode;
  description?: ReactNode;
  action?: CalloutAction;
  onDismiss: () => void;
}

/** The icon, the words, the action and the close button. */
function Body({ tone, title, description, action, onDismiss }: BodyProps) {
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
      <IconButton icon={X} label="Close" onPress={onDismiss} variant="ghost" size="sm" />
    </>
  );
}

function Item({ toast, queue }: { toast: QueuedToast<ToastContent>; queue: ToastQueue }) {
  const { tone, title, description, action } = toast.content;
  const element = useRef<HTMLDivElement>(null);

  // React Aria 1.23.0's UNSTABLE_ToastRegion only pauses timers on hover/focus transitions,
  // so a toast mounting into an already-hovered or focused region starts its own clock.
  // Calling the queue's supported `pauseAll()` avoids reaching into `toast.timer` internals;
  // UNSTABLE_ usage remains confined to this file and is guarded by browser contract tests.
  useEffect(() => {
    const region = element.current?.closest(".vps-toast-region");
    if (
      region?.hasAttribute("data-hovered") ||
      region?.matches(":hover") ||
      region?.contains(document.activeElement)
    ) {
      internalsOf(queue).aria.pauseAll();
    }
  }, [queue, toast]);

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
      />
    </AriaToast>
  );
}

/**
 * Keeps currently visible announcements in append-only order so newly visible toasts are
 * always appended at the end of the polite log and existing DOM nodes never move.
 */
function reconcileAnnouncements(
  previous: readonly ToastAnnouncement[],
  visible: readonly QueuedToast<ToastContent>[],
): readonly ToastAnnouncement[] {
  const visibleKeys = new Set(visible.map((entry) => entry.key));
  const kept = previous.filter((entry) => visibleKeys.has(entry.key));
  const keptKeys = new Set(kept.map((entry) => entry.key));
  const added: ToastAnnouncement[] = [];
  // Append newly visible toasts oldest-first so a batch announces in arrival order.
  for (let index = visible.length - 1; index >= 0; index -= 1) {
    const entry = visible[index];
    if (entry && !keptKeys.has(entry.key)) {
      added.push({ key: entry.key, message: toastAnnouncement(entry.content) });
    }
  }
  if (added.length === 0 && kept.length === previous.length) return previous;
  return [...kept, ...added];
}

/**
 * A polite live region that is on the page before any toast, so that each one is heard as it
 * becomes visible (never while waiting behind `maxVisible`). It is marked as an announcer,
 * which React Aria leaves audible under a modal.
 */
function Announcer({ queue }: { queue: ToastQueue }) {
  const { aria } = internalsOf(queue);
  const subscribe = useCallback(
    (onChange: () => void) => aria.subscribe(onChange),
    [aria],
  );
  const getVisible = useCallback(() => aria.visibleToasts, [aria]);
  const visible = useSyncExternalStore(subscribe, getVisible, getVisible);
  const [entries, setEntries] = useState<readonly ToastAnnouncement[]>(() =>
    reconcileAnnouncements([], visible),
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reconciles monotonically keyed live-region entries with external toast store snapshot
    setEntries((previous) => reconcileAnnouncements(previous, visible));
  }, [visible]);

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
}

/**
 * Where toasts appear: once, near the root of the app. It is drawn in the body, above modals,
 * and stays usable while one is open. F6 moves to it; closing its last toast moves focus back.
 */
export function ToastRegion({ queue }: ToastRegionProps) {
  return (
    <>
      <Announcer queue={queue} />
      <AboveModals>
        <AriaToastRegion queue={internalsOf(queue).aria} className="vps-toast-region">
          {({ toast }) => <Item toast={toast} queue={queue} />}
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
