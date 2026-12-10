// Which modal is on top (Linear PLT-81; PLT-54 batch 7). Overlays are drawn in the body, and
// tooltips and popovers are layered above modals, so that the ones opened inside a dialog show
// over it. The other side of that: an overlay left open on the page behind must go when a
// modal opens, or it would be drawn over the scrim.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

const openModals: string[] = [];
const listeners = new Set<() => void>();
const changed = () => {
  for (const listener of listeners) listener();
};

/** The modal an overlay's trigger is in: null on the page itself. */
const ModalContext = createContext<string | null>(null);

/** Where a trigger is when it is drawn above every modal, so nothing covers it. */
const aboveModals = "above-modals";

/** Wraps what stays usable over a modal, such as toasts (PLT-82): their tooltips still open. */
export function AboveModals({ children }: PropsWithChildren) {
  return <ModalContext.Provider value={aboveModals}>{children}</ModalContext.Provider>;
}

/** Wraps a modal's content for as long as it is on screen. */
export function ModalLayer({ children }: PropsWithChildren) {
  const id = useId();
  useLayoutEffect(() => {
    openModals.push(id);
    changed();
    return () => {
      openModals.splice(openModals.lastIndexOf(id), 1);
      changed();
    };
  }, [id]);
  return <ModalContext.Provider value={id}>{children}</ModalContext.Provider>;
}

/**
 * The open state of a tooltip or popover. It closes when a modal opens over its trigger, and
 * does not open while its trigger is covered (a hover delay that runs out late, say). A
 * controlled `isOpen` is the caller's, and is left alone.
 */
export function useCoverableOpenState(
  isOpen: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((isOpen: boolean) => void) | undefined,
): [boolean, (isOpen: boolean) => void] {
  const home = useContext(ModalContext);
  const [uncontrolled, setUncontrolled] = useState(defaultOpen ?? false);
  const open = isOpen ?? uncontrolled;

  const isCovered = useCallback(() => {
    const top = openModals.at(-1);
    return home !== aboveModals && top !== undefined && top !== home;
  }, [home]);

  const setOpen = useCallback(
    (next: boolean) => {
      if (next && isCovered()) return;
      setUncontrolled(next);
      onOpenChange?.(next);
    },
    [isCovered, onOpenChange],
  );

  const latest = useRef({ open, isCovered, setOpen });
  useEffect(() => {
    latest.current = { open, isCovered, setOpen };
  });
  useEffect(() => {
    const onChange = () => {
      const { open, isCovered, setOpen } = latest.current;
      if (open && isCovered()) setOpen(false);
    };
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  return [open, setOpen];
}
