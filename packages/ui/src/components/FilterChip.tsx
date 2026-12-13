// Filter chip (Linear ENG-006 §6, §14.1; PLT-61). A pill that turns one filter on or off.
// Built on React Aria Components' ToggleButton, so it is a real button with
// aria-pressed, Space and Enter toggle it, and the stylesheet reads React Aria's data
// attributes (ADR-013).
import type { RegistryIcon } from "../icons/Icon";
import type { ReactNode } from "react";
import { ToggleButton } from "react-aria-components";
import { Check, Icon } from "../icons";

export interface FilterChipProps {
  /** Whether the filter is on, for a controlled chip. */
  isSelected?: boolean;
  defaultSelected?: boolean;
  onChange?: (isSelected: boolean) => void;
  isDisabled?: boolean;
  id?: string;
  autoFocus?: boolean;
  "aria-describedby"?: string;
  "aria-controls"?: string;
  /** The name of the filter, in sentence case: "Assignee". It is the accessible name. */
  children: ReactNode;
  /** An optional 14 px icon before the label. A check replaces it while pressed. */
  icon?: RegistryIcon;
  /** An optional count after the label, such as how many values the filter holds. */
  count?: number;
}

/** Pill toggle button used to enable or disable a view filter, with optional count. */
export function FilterChip({ children, icon, count, ...behaviour }: FilterChipProps) {
  return (
    <ToggleButton {...behaviour} className="vps-filter-chip" data-shape="pill">
      {({ isSelected }) => (
        <>
          {/* While pressed, a check shows, in place of the chip's own icon (§8). */}
          {isSelected ? (
            <Icon icon={Check} size="sm" color="inherit" />
          ) : icon ? (
            <Icon icon={icon} size="sm" color="inherit" />
          ) : null}
          <span className="vps-filter-chip__label">{children}</span>
          {count === undefined ? null : (
            <span className="vps-filter-chip__count">{count}</span>
          )}
        </>
      )}
    </ToggleButton>
  );
}
