// Which modal is on top (Linear ENG-006 §19.4; PLT-81; PLT-88, audit A-10). Overlays are
// drawn in the body, and tooltips and popovers are layered above modals, so that the ones
// opened inside a dialog show over it. The other side of that: an overlay left open on the
// page behind must go when a modal opens, or it would be drawn over the scrim.
//
// React Aria's Modal and ModalOverlay do not write `data-ismodal` or `aria-modal` attributes
// (they hide outside content with `aria-hidden` / `inert`). This global store is the single
// source of truth for open Vulto modals; `document.documentElement[data-modal-open]` is
// derived from it. Keying the store on `Symbol.for` on `globalThis` lets two copies of
// `@vps/ui` and two React roots share one modal stack.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";

const MODAL_STORE_KEY = Symbol.for("@vps/ui/modal-store");

interface ModalStore {
  stack: string[];
  snapshot: readonly string[];
  listeners: Set<() => void>;
  nextId: number;
}

const emptyStack: readonly string[] = [];

function getModalStore(): ModalStore {
  const host = globalThis as Record<symbol, ModalStore | undefined>;
  let store = host[MODAL_STORE_KEY];
  if (!store) {
    store = {
      stack: [],
      snapshot: emptyStack,
      listeners: new Set(),
      nextId: 0,
    };
    host[MODAL_STORE_KEY] = store;
  }
  return store;
}

function syncModalAttribute(isOpen: boolean): void {
  if (typeof document === "undefined") return;
  if (isOpen) {
    document.documentElement.setAttribute("data-modal-open", "true");
  } else {
    document.documentElement.removeAttribute("data-modal-open");
  }
}

function notify(store: ModalStore): void {
  store.snapshot = store.stack.length === 0 ? emptyStack : [...store.stack];
  syncModalAttribute(store.stack.length > 0);
  for (const listener of store.listeners) listener();
}

function subscribe(listener: () => void): () => void {
  const store = getModalStore();
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

function getSnapshot(): readonly string[] {
  return getModalStore().snapshot;
}

function getServerSnapshot(): readonly string[] {
  return emptyStack;
}

/** Whether any Vulto modal (Dialog, ConfirmDialog, CommandPalette, AppShell drawer) is currently open. */
export function hasOpenModal(): boolean {
  return getModalStore().stack.length > 0;
}

/** Whether the given modal layer id is currently the topmost open modal. */
export function isTopModal(id: string): boolean {
  return getModalStore().stack.at(-1) === id;
}

/**
 * React hook reporting whether any Vulto modal is currently open across all React roots and
 * package instances. Controlled overlays must close themselves when a modal opens
 * (ENG-006 §19.4); this hook lets them observe the modal stack.
 */
export function useIsModalOpen(): boolean {
  const stack = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return stack.length > 0;
}

/** The modal an overlay's trigger is in: null on the page itself. */
export const ModalContext = createContext<string | null>(null);

/** Where a trigger is when it is drawn above every modal, so nothing covers it. */
const aboveModals = "above-modals";

/** Wraps what stays usable over a modal, such as toasts (PLT-82): their tooltips still open. */
export function AboveModals({ children }: PropsWithChildren) {
  return <ModalContext.Provider value={aboveModals}>{children}</ModalContext.Provider>;
}

/**
 * Registers a modal layer on the global stack while `isActive` is true, returning its id (or
 * `null` while inactive). Lets a persistent host such as the `AppShell` overlay drawer join
 * the modal stack without unmounting and remounting its children when it opens or closes.
 */
export function useModalLayer(isActive: boolean): string | null {
  // Unique across React roots and duplicate package copies via the shared global counter.
  const [id] = useState(() => `vps-modal-${++getModalStore().nextId}`);
  useLayoutEffect(() => {
    if (!isActive) return undefined;
    const store = getModalStore();
    store.stack.push(id);
    notify(store);
    return () => {
      const index = store.stack.lastIndexOf(id);
      if (index !== -1) store.stack.splice(index, 1);
      notify(store);
    };
  }, [id, isActive]);
  return isActive ? id : null;
}

/** Wraps a modal's content for as long as it is on screen. */
export function ModalLayer({ children }: PropsWithChildren) {
  const id = useModalLayer(true);
  return <ModalContext.Provider value={id}>{children}</ModalContext.Provider>;
}

/**
 * The open state of a tooltip, menu or popover. An uncontrolled overlay closes when a modal
 * opens over its trigger, and does not open while its trigger is covered (a hover delay that
 * runs out late, say). Controlled overlays (`isOpen` provided) are owned by the caller and
 * must close themselves when a modal opens (ENG-006 §19.4; see `useIsModalOpen`).
 */
export function useCoverableOpenState(
  isOpen: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((isOpen: boolean) => void) | undefined,
): [boolean, (isOpen: boolean) => void, boolean] {
  const home = useContext(ModalContext);
  const stack = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [uncontrolled, setUncontrolled] = useState(defaultOpen ?? false);
  const open = isOpen ?? uncontrolled;

  const top = stack.at(-1);
  const covered = home !== aboveModals && top !== undefined && top !== home;

  const setOpen = useCallback(
    (next: boolean) => {
      const currentTop = getModalStore().stack.at(-1);
      const currentlyCovered =
        home !== aboveModals && currentTop !== undefined && currentTop !== home;
      if (next && currentlyCovered) return;
      setUncontrolled(next);
      onOpenChange?.(next);
    },
    [home, onOpenChange],
  );

  useEffect(() => {
    if (open && covered && isOpen === undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dismisses uncontrolled overlay when a modal layer opens above it
      setUncontrolled(false);
      onOpenChange?.(false);
    }
  }, [open, covered, isOpen, onOpenChange]);

  return [open, setOpen, covered];
}
