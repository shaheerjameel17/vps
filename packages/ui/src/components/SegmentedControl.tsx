// Segmented control (Linear ENG-006 §6, §19.7; ADR-013; PLT-97, PLT-115).
// Single-select group of 2 to 5 segments built on React Aria RadioGroup + Radio so arrow
// keys move and select, roving focus works, and RTL mirrors automatically.
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Radio as AriaRadio, RadioGroup as AriaRadioGroup } from "react-aria-components";
import { Icon } from "../icons";
import type { RegistryIcon } from "../icons/Icon";
import type { Key, ValidationBehavior, ValidationResult } from "../types";
import { devWarnOnce } from "./internal/devWarn";
import { FieldShell, normalizeValidationError } from "./internal/FieldShell";
import { useControlledState } from "./internal/useControlledState";

export type SegmentedControlSize = "sm" | "md";

export interface SegmentedControlItem {
  /** Stable key reported by `onSelectionChange`. */
  id: Key;
  /** Visible text and accessible name of the segment. */
  label: string;
  /** Optional 14 px icon before the label. */
  icon?: RegistryIcon;
  isDisabled?: boolean;
}

export interface SegmentedControlProps {
  /** Accessible name of the segmented control group (required). */
  "aria-label": string;
  /** Two to five segments to choose from. */
  items: readonly SegmentedControlItem[];
  /** Controlled selected segment key (§19.7). */
  selectedKey?: Key;
  /** Uncontrolled initial segment key. */
  defaultSelectedKey?: Key;
  /** Called when the selected segment changes (§19.7). */
  onSelectionChange?: (key: Key) => void;
  /** Optional helper text shown below the control. */
  description?: ReactNode;
  /** Shown, with an icon, while the control is invalid. */
  errorMessage?: ReactNode;
  /** Height following the density tokens (`sm` or `md`). Defaults to `sm`. */
  size?: SegmentedControlSize;
  isDisabled?: boolean;
  isRequired?: boolean;
  isInvalid?: boolean;
  /** Checks the selected key; return a message, or `true` or nothing when valid. */
  validate?: (key: Key) => ValidationResult;
  validationBehavior?: ValidationBehavior;
  id?: string;
  name?: string;
}

/** Compact single-choice segmented toggle group with validation support. */
export function SegmentedControl({
  "aria-label": ariaLabel,
  items,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  description,
  errorMessage,
  size = "sm",
  isDisabled,
  isRequired,
  isInvalid,
  validate,
  validationBehavior,
  id,
  name,
}: SegmentedControlProps) {
  if (items.length < 2 || items.length > 5) {
    devWarnOnce(
      "segmented-control-range",
      `@vps/ui: SegmentedControl expects 2 to 5 items (received ${items.length}; ENG-006 §6).`,
    );
  }

  const [activeKey, handleChange] = useControlledState<Key>(
    selectedKey,
    defaultSelectedKey ?? items[0]?.id ?? "",
    onSelectionChange,
  );
  const groupRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    if (event.key !== "Home" && event.key !== "End") return;

    const enabledIndices = items
      .map((item, index) => (item.isDisabled ? -1 : index))
      .filter((index) => index >= 0);
    if (enabledIndices.length === 0) return;

    const targetIndex =
      event.key === "Home" ? enabledIndices.at(0) : enabledIndices.at(-1);
    if (targetIndex === undefined) return;
    const targetItem = items[targetIndex];
    if (!targetItem) return;

    event.preventDefault();
    handleChange(targetItem.id);

    const radios = groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]');
    const targetRadio = radios?.[targetIndex];
    if (targetRadio) {
      const input = targetRadio.querySelector<HTMLElement>("input") ?? targetRadio;
      input.focus();
    }
  };

  const descriptionId = useId();
  const errorId = useId();
  const validationError = validate ? normalizeValidationError(validate(activeKey)) : null;
  const effectiveInvalid = Boolean(isInvalid) || validationError !== null;
  const effectiveErrorMessage = errorMessage ?? validationError ?? undefined;
  const describedBy = [
    description ? descriptionId : undefined,
    effectiveInvalid && effectiveErrorMessage ? errorId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- event delegation wrapper catching bubbling arrow keydown events from React Aria RadioGroup
    <div ref={groupRef} onKeyDown={handleKeyDown}>
      <AriaRadioGroup
        aria-label={ariaLabel}
        aria-describedby={describedBy || undefined}
        orientation="horizontal"
        value={activeKey}
        onChange={handleChange}
        isDisabled={isDisabled}
        isRequired={isRequired}
        isInvalid={effectiveInvalid || undefined}
        validationBehavior={validationBehavior}
        id={id}
        name={name}
        className="vps-segmented-control"
        data-size={size}
      >
        {items.map((item) => (
          <AriaRadio
            key={item.id}
            value={item.id}
            isDisabled={item.isDisabled}
            className="vps-segmented-control__segment"
          >
            {item.icon ? <Icon icon={item.icon} size="sm" color="inherit" /> : null}
            <span className="vps-segmented-control__label">{item.label}</span>
          </AriaRadio>
        ))}
      </AriaRadioGroup>
      {description || (effectiveInvalid && effectiveErrorMessage) ? (
        <div className="vps-segmented-control__feedback">
          {description ? (
            <p id={descriptionId} className="vps-description">
              {description}
            </p>
          ) : null}
          {effectiveInvalid && effectiveErrorMessage ? (
            <FieldShell
              errorMessage={effectiveErrorMessage}
              isStandaloneError
              isInvalid
              errorId={errorId}
            >
              {null}
            </FieldShell>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
