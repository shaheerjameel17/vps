// Internal opener-focus capture and return hook (Linear PLT-115, audit A-25).
import { useEffect, useRef, type RefObject } from "react";

export interface UseFocusReturnOptions {
  /** Initial open state to match mount-time transitions. */
  initialOpen?: boolean;
  /** Container ref whose descendants should not overwrite the captured opener. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Called right after capturing the opener when opening. */
  onOpen?: () => void;
  /** Returns whether focus should be restored automatically on close. */
  shouldRestore?: () => boolean;
  /** Clears opener ref on close (used by overlays like drawers). */
  clearOnClose?: boolean;
}

/**
 * Captures `document.activeElement` when `isOpen` transitions to `true` and restores
 * focus to it when `isOpen` transitions to `false`.
 */
export function useFocusReturn(
  isOpen: boolean,
  options: UseFocusReturnOptions = {},
): RefObject<HTMLElement | null> {
  const {
    initialOpen = false,
    containerRef,
    onOpen,
    shouldRestore,
    clearOnClose = false,
  } = options;
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(initialOpen);
  const callbacksRef = useRef({ onOpen, shouldRestore });
  useEffect(() => {
    callbacksRef.current = { onOpen, shouldRestore };
  });

  useEffect(() => {
    if (isOpen === wasOpenRef.current) return;
    wasOpenRef.current = isOpen;
    if (isOpen) {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        if (!containerRef?.current?.contains(active)) {
          openerRef.current = active;
        }
      } else if (clearOnClose) {
        openerRef.current = null;
      }
      callbacksRef.current.onOpen?.();
    } else {
      const opener = openerRef.current;
      if (clearOnClose) openerRef.current = null;
      const allow = callbacksRef.current.shouldRestore?.() ?? true;
      if (allow && opener?.isConnected) {
        opener.focus();
      }
    }
  }, [isOpen, containerRef, clearOnClose]);

  return openerRef;
}
