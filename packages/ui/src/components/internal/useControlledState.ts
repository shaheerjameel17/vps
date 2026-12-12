// Internal controlled/uncontrolled state hook (Linear PLT-115, audit A-25).
import { useCallback, useState } from "react";

/**
 * Manages a value that may be either controlled (`controlled !== undefined`) or
 * uncontrolled (initialized from `defaultValue`). Returns `[currentValue, setValue]`.
 */
export function useControlledState<T>(
  controlled: T | undefined,
  defaultValue: T | (() => T),
  onChange?: (value: T) => void,
): readonly [T, (next: T) => void] {
  const [uncontrolled, setUncontrolled] = useState<T>(defaultValue);
  const isControlled = controlled !== undefined;
  const value = isControlled ? controlled : uncontrolled;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) {
        setUncontrolled(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  return [value, setValue] as const;
}
