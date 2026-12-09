// The command palette's global shortcut (PRD-008 §5: Cmd/Ctrl + K; ENG-006 §7; PLT-66). The
// decision is a pure function of the key event and the platform, so tests need no browser;
// the hook only attaches it to the document. No React Aria: this is a document listener,
// not a widget (ADR-013 §3.4).
import { useEffect, useRef } from "react";
import { detectPlatform, type Platform } from "./shortcut";

/** The shortcut as Keycap and Tooltip write it. Mod is ⌘ on a Mac and Ctrl elsewhere. */
export const commandPaletteShortcut = "Mod+K";

/** The part of a keyboard event the decision reads, so a test can pass a plain object. */
export interface ShortcutEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  /** 229 is what browsers report for a key that an input method is handling. */
  keyCode?: number;
  defaultPrevented?: boolean;
}

/** The keyCode a browser reports while an input method has the key. */
const imeKeyCode = 229;

/**
 * What marks a modal that is open: React Aria's modal overlays carry `data-ismodal`, and
 * any other modal dialog declares itself with aria-modal.
 */
const openModalSelector = '[data-ismodal="true"], [aria-modal="true"]';

/** Whether a modal (the palette itself or another) is open in this document. */
export function isAnotherModalOpen(root: ParentNode = document): boolean {
  return root.querySelector(openModalSelector) !== null;
}

/**
 * Whether this key event is Mod+K on this platform. Mod is Command on a Mac and Control
 * elsewhere, and the other of the two must be up, so Ctrl+K on a Mac (kill line in a text
 * field) is left alone. Shift and Alt must be up too. Nothing fires while an input method
 * composes text (IME), for a key held down, or for an event another handler has taken.
 */
export function isCommandPaletteShortcut(
  event: ShortcutEventLike,
  platform: Platform,
): boolean {
  if (event.isComposing || event.keyCode === imeKeyCode) return false;
  if (event.repeat || event.defaultPrevented) return false;
  if (event.key.toLowerCase() !== "k") return false;
  if (event.altKey || event.shiftKey) return false;
  return platform === "mac"
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;
}

export interface CommandPaletteShortcutOptions {
  /** Runs when the shortcut is pressed and the palette may open. */
  onOpen: () => void;
  /** Turn the shortcut off, for a screen that has its own use of the key. */
  isDisabled?: boolean;
  /** Overrides the detected platform, for docs and tests. */
  platform?: Platform;
}

/**
 * Opens the command palette on Mod+K, on the whole document. It does nothing while an
 * input method is composing, and it does not fire when a modal (another dialog, or the
 * palette itself) is already open, so the key keeps its meaning there. When it fires it
 * stops the browser's own Ctrl+K (the address bar in some browsers).
 */
export function useCommandPaletteShortcut({
  onOpen,
  isDisabled = false,
  platform,
}: CommandPaletteShortcutOptions): void {
  // The latest callback, without re-attaching the listener on every render.
  const latest = useRef(onOpen);
  useEffect(() => {
    latest.current = onOpen;
  });

  useEffect(() => {
    if (isDisabled) return undefined;
    const resolved = platform ?? detectPlatform();
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isCommandPaletteShortcut(event, resolved)) return;
      if (isAnotherModalOpen()) return;
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isDisabled, platform]);
}
