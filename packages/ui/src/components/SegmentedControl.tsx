// Segmented control (Linear ENG-006 §6, §19.7; ADR-013; PLT-97).
// Single-select group of 2 to 5 segments built on React Aria RadioGroup + Radio so arrow
// keys move and select, roving focus works, and RTL mirrors automatically.
import { useRef, useState, type KeyboardEvent } from "react";
import { Radio as AriaRadio, RadioGroup as AriaRadioGroup } from "react-aria-components";
import { Icon } from "../icons";
import type { RegistryIcon } from "../icons/Icon";
import type { Key } from "../types";

declare const process: { env: { NODE_ENV?: string } };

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
  /** Height following the density tokens (`sm` or `md`). Defaults to `sm`. */
  size?: SegmentedControlSize;
  isDisabled?: boolean;
  id?: string;
  name?: string;
}

let warnedOutOfRange = false;

function warnSegmentCount(count: number): void {
  if (warnedOutOfRange) return;
  try {
    if (process.env.NODE_ENV === "production") return;
  } catch {
    return;
  }
  warnedOutOfRange = true;
  console.warn(
    `@vps/ui: SegmentedControl expects 2 to 5 items (received ${count}; ENG-006 §6).`,
  );
}

export function SegmentedControl({
  "aria-label": ariaLabel,
  items,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  size = "sm",
  isDisabled,
  id,
  name,
}: SegmentedControlProps) {
  if (items.length < 2 || items.length > 5) {
    warnSegmentCount(items.length);
  }

  const initialKey = defaultSelectedKey ?? items[0]?.id ?? "";
  const [uncontrolledKey, setUncontrolledKey] = useState<Key>(initialKey);
  const activeKey = selectedKey ?? uncontrolledKey;
  const groupRef = useRef<HTMLDivElement>(null);

  const handleChange = (next: string) => {
    if (selectedKey === undefined) {
      setUncontrolledKey(next);
    }
    onSelectionChange?.(next);
  };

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

  return (
    <div ref={groupRef} onKeyDown={handleKeyDown}>
      <AriaRadioGroup
        aria-label={ariaLabel}
        orientation="horizontal"
        value={activeKey}
        onChange={handleChange}
        isDisabled={isDisabled}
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
    </div>
  );
}
