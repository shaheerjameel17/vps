import { useEffect, useRef, type RefObject } from "react";
import { useFocusable } from "react-aria/useFocusable";

/**
 * What a person types in or picks a value with. A Select is a button that opens a list. A choice
 * that is already there (radios, segments, a checkbox, a switch, a slider) is passed over, so
 * that a person can type at once in a form that starts with one.
 */
const fields =
  'input:not([type="hidden"], [type="radio"], [type="checkbox"], [type="range"]), textarea, select, [role="spinbutton"], button[aria-haspopup="listbox"]';
/** Not to be focused, or not to be changed: the field itself, or a group around it. */
const passedOver =
  ':disabled, [readonly], [hidden], [inert], [aria-disabled="true"], [aria-readonly="true"], [aria-hidden="true"]';

const firstField = (body: HTMLElement) =>
  [...body.querySelectorAll<HTMLElement>(fields)].find(
    (field) => field.tabIndex >= 0 && !field.closest(passedOver),
  ) ?? null;

/** Also false where there is no matchMedia, as in jsdom. */
const isTouchScreen = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;

/**
 * Focuses the first enabled, editable field of a dialog's body when the dialog opens (Linear
 * PLT-177). Nothing happens when the dialog holds the focus already, because a field asked for
 * it with `autoFocus`; when there is no such field; or on a touch screen, where a keyboard
 * would cover the dialog. React Aria then focuses the dialog itself.
 */
export function useFirstFieldFocus(
  body: RefObject<HTMLElement | null>,
  isEnabled: boolean,
): void {
  const field = useRef<HTMLElement>(null);
  // Runs after the effects of the fields inside, and before the one of the dialog around.
  useEffect(() => {
    const element = body.current;
    const dialog = element?.closest('[role="dialog"]');
    field.current =
      isEnabled &&
      element &&
      !dialog?.contains(document.activeElement) &&
      !isTouchScreen()
        ? firstField(element)
        : null;
    // Only as it opens: a field that appears later must not take the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);
  // React Aria's own autoFocus, which waits for a screen reader's cursor where it has to.
  useFocusable({ autoFocus: true }, field);
}
