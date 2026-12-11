// Display options popover (Linear ENG-006 §14.3, §16.8, §19.4, §19.5, §19.7; ADR-013;
// PLT-35, PLT-51). Holds the view's layout switcher (List / Board / Timeline), grouping,
// sub-grouping and ordering selects, boolean toggles, and selectable display-property pills
// inside a non-modal popover triggered by a circle SlidersHorizontal icon button.
//
// Because C03 has no SegmentedControl primitive yet (scheduled in PLT-62), the layout
// switcher is built minimally inside this pattern on React Aria RadioGroup + Radio with
// horizontal arrow-key navigation.
import { useState, type KeyboardEvent } from "react";
import { Radio as AriaRadio, RadioGroup as AriaRadioGroup } from "react-aria-components";
import {
  CalendarRange,
  FolderKanban,
  Icon,
  ListTodo,
  SlidersHorizontal,
  Undo2,
} from "../icons";
import type { LucideIcon } from "../icons/Icon";
import type { Key, Placement, Selection } from "../types";
import { Button, IconButton, type ButtonSize, type ButtonVariant } from "./Button";
import { useCoverableOpenState } from "./modalLayer";
import { PopoverTrigger } from "./Popover";
import { Select, type SelectOption } from "./Select";
import { SelectionChipGroup, type SelectionChipItem } from "./SelectionChip";
import { Switch } from "./Switch";

export interface DisplayLayoutOption {
  /** Key reported by `onLayoutSelectionChange`. */
  id: Key;
  /** Visible text and accessible name of the layout choice. */
  label: string;
  /** Optional 14 px icon before the label. */
  icon?: LucideIcon;
  isDisabled?: boolean;
}

export interface DisplayOptionToggle {
  /** Stable key for the toggle row. */
  id: Key;
  /** Visible label and accessible name of the switch. */
  label: string;
  /** Controlled switch state (§19.7). */
  isSelected?: boolean;
  /** Uncontrolled initial switch state. */
  defaultSelected?: boolean;
  /** Called when the switch flips (§19.7). */
  onChange?: (isSelected: boolean) => void;
  isDisabled?: boolean;
}

export const defaultDisplayLayouts: readonly DisplayLayoutOption[] = [
  { id: "list", label: "List", icon: ListTodo },
  { id: "board", label: "Board", icon: FolderKanban },
  { id: "timeline", label: "Timeline", icon: CalendarRange },
];

export interface DisplayOptionsPanelProps {
  /** Layout choices for the top segmented toggle. Defaults to List, Board, Timeline. Pass `[]` to omit. */
  layouts?: readonly DisplayLayoutOption[];
  /** Accessible name of the layout radio group. */
  layoutLabel?: string;
  /** Controlled selected layout key (§19.7). */
  selectedLayoutKey?: Key;
  /** Uncontrolled initial layout key. */
  defaultSelectedLayoutKey?: Key;
  /** Called when the layout choice changes (§19.7). */
  onLayoutSelectionChange?: (key: Key) => void;

  /** Options for the Grouping select. Omit or pass empty to hide. */
  groupingOptions?: readonly SelectOption[];
  groupingLabel?: string;
  selectedGroupingKey?: Key | null;
  defaultSelectedGroupingKey?: Key | null;
  onGroupingSelectionChange?: (key: Key | null) => void;

  /** Options for the Sub-grouping select. Omit or pass empty to hide. */
  subGroupingOptions?: readonly SelectOption[];
  subGroupingLabel?: string;
  selectedSubGroupingKey?: Key | null;
  defaultSelectedSubGroupingKey?: Key | null;
  onSubGroupingSelectionChange?: (key: Key | null) => void;

  /** Options for the Ordering select. Omit or pass empty to hide. */
  orderingOptions?: readonly SelectOption[];
  orderingLabel?: string;
  selectedOrderingKey?: Key | null;
  defaultSelectedOrderingKey?: Key | null;
  onOrderingSelectionChange?: (key: Key | null) => void;

  /** Boolean view toggles rendered as Switches. */
  toggles?: readonly DisplayOptionToggle[];
  /** Accessible group heading for the toggles section. */
  togglesLabel?: string;

  /** Selectable display-property pills rendered via SelectionChipGroup. */
  properties?: readonly SelectionChipItem[];
  /** Visible heading and accessible name for the display-property pills. */
  propertiesLabel?: string;
  /** Controlled set of visible display-property keys (§19.7). */
  selectedPropertyKeys?: Selection;
  defaultSelectedPropertyKeys?: Selection;
  onPropertySelectionChange?: (keys: Set<string>) => void;

  /** Optional reset action shown at the bottom of the panel. */
  onReset?: () => void;
  resetLabel?: string;
}

interface InternalPanelProps extends DisplayOptionsPanelProps {
  /** Internal callback used by DisplayOptions so Escape on property chips closes the popover instead of clearing all chips. */
  onEscapeClose?: () => void;
}

export interface DisplayOptionsProps extends DisplayOptionsPanelProps {
  /** Accessible name and tooltip of the trigger button, and name of the popover dialog. */
  label?: string;
  /** Optional keyboard shortcut shown in the trigger button's tooltip. */
  shortcut?: string;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  /** Where the popover opens relative to the trigger. Defaults to `bottom end`. */
  placement?: Placement;
  /** Controlled popover open state (§19.7). */
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/**
 * The panel content of `DisplayOptions`. Rendered inside `PopoverTrigger` by `DisplayOptions`,
 * and also exported via `@vps/ui/internal` so docs pages can show the panel statically.
 */
export function DisplayOptionsPanel({
  layouts = defaultDisplayLayouts,
  layoutLabel = "Layout",
  selectedLayoutKey,
  defaultSelectedLayoutKey,
  onLayoutSelectionChange,
  groupingOptions,
  groupingLabel = "Grouping",
  selectedGroupingKey,
  defaultSelectedGroupingKey,
  onGroupingSelectionChange,
  subGroupingOptions,
  subGroupingLabel = "Sub-grouping",
  selectedSubGroupingKey,
  defaultSelectedSubGroupingKey,
  onSubGroupingSelectionChange,
  orderingOptions,
  orderingLabel = "Ordering",
  selectedOrderingKey,
  defaultSelectedOrderingKey,
  onOrderingSelectionChange,
  toggles,
  togglesLabel = "View options",
  properties,
  propertiesLabel = "Display properties",
  selectedPropertyKeys,
  defaultSelectedPropertyKeys,
  onPropertySelectionChange,
  onReset,
  resetLabel = "Reset to defaults",
  onEscapeClose,
}: InternalPanelProps) {
  const initialLayout = defaultSelectedLayoutKey ?? layouts[0]?.id ?? "list";
  const [uncontrolledLayout, setUncontrolledLayout] = useState<Key>(initialLayout);
  const activeLayout = selectedLayoutKey ?? uncontrolledLayout;

  const handleLayoutChange = (next: string) => {
    if (selectedLayoutKey === undefined) setUncontrolledLayout(next);
    onLayoutSelectionChange?.(next);
  };

  const hasLayouts = layouts.length > 0;
  const hasGrouping = (groupingOptions?.length ?? 0) > 0;
  const hasSubGrouping = (subGroupingOptions?.length ?? 0) > 0;
  const hasOrdering = (orderingOptions?.length ?? 0) > 0;
  const hasSelects = hasGrouping || hasSubGrouping || hasOrdering;
  const hasToggles = (toggles?.length ?? 0) > 0;
  const hasProperties = (properties?.length ?? 0) > 0;

  const handlePropertiesKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && onEscapeClose) {
      event.preventDefault();
      event.stopPropagation();
      onEscapeClose();
    }
  };

  return (
    <div className="vps-display-options">
      {hasLayouts ? (
        <div className="vps-display-options__section">
          <AriaRadioGroup
            aria-label={layoutLabel}
            orientation="horizontal"
            value={activeLayout}
            onChange={handleLayoutChange}
            className="vps-display-options__layout"
          >
            {layouts.map((option) => (
              <AriaRadio
                key={option.id}
                value={option.id}
                isDisabled={option.isDisabled}
                className="vps-display-options__segment"
              >
                {option.icon ? (
                  <Icon icon={option.icon} size="sm" color="inherit" />
                ) : null}
                <span>{option.label}</span>
              </AriaRadio>
            ))}
          </AriaRadioGroup>
        </div>
      ) : null}

      {hasSelects ? (
        <div className="vps-display-options__section vps-display-options__selects">
          {hasGrouping && groupingOptions ? (
            <Select
              label={groupingLabel}
              options={groupingOptions}
              selectedKey={selectedGroupingKey}
              defaultSelectedKey={defaultSelectedGroupingKey}
              onSelectionChange={onGroupingSelectionChange}
            />
          ) : null}
          {hasSubGrouping && subGroupingOptions ? (
            <Select
              label={subGroupingLabel}
              options={subGroupingOptions}
              selectedKey={selectedSubGroupingKey}
              defaultSelectedKey={defaultSelectedSubGroupingKey}
              onSelectionChange={onSubGroupingSelectionChange}
            />
          ) : null}
          {hasOrdering && orderingOptions ? (
            <Select
              label={orderingLabel}
              options={orderingOptions}
              selectedKey={selectedOrderingKey}
              defaultSelectedKey={defaultSelectedOrderingKey}
              onSelectionChange={onOrderingSelectionChange}
            />
          ) : null}
        </div>
      ) : null}

      {hasToggles && toggles ? (
        <div
          className="vps-display-options__section vps-display-options__toggles"
          role="group"
          aria-label={togglesLabel}
        >
          {toggles.map((toggle) => (
            <div key={toggle.id} className="vps-display-options__toggle-row">
              <Switch
                isSelected={toggle.isSelected}
                defaultSelected={toggle.defaultSelected}
                onChange={toggle.onChange}
                isDisabled={toggle.isDisabled}
              >
                {toggle.label}
              </Switch>
            </div>
          ))}
        </div>
      ) : null}

      {hasProperties && properties ? (
        <div
          className="vps-display-options__section vps-display-options__properties"
          onKeyDownCapture={handlePropertiesKeyDownCapture}
        >
          <span className="vps-display-options__heading">{propertiesLabel}</span>
          <SelectionChipGroup
            label={propertiesLabel}
            selectionMode="multiple"
            items={properties}
            selectedKeys={selectedPropertyKeys}
            defaultSelectedKeys={defaultSelectedPropertyKeys}
            onSelectionChange={onPropertySelectionChange}
          />
        </div>
      ) : null}

      {onReset ? (
        <div className="vps-display-options__footer">
          <Button variant="ghost" size="sm" iconStart={Undo2} onPress={onReset}>
            {resetLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The Display options trigger and popover (ENG-006 §16.8; PLT-35, PLT-51).
 * Circle `SlidersHorizontal` icon button opening a non-modal popover; Escape closes it
 * and returns focus to the trigger.
 */
export function DisplayOptions({
  label = "Display options",
  shortcut,
  triggerVariant = "secondary",
  triggerSize = "sm",
  placement = "bottom end",
  isOpen,
  defaultOpen,
  onOpenChange,
  ...panel
}: DisplayOptionsProps) {
  const [open, setOpen] = useCoverableOpenState(isOpen, defaultOpen, onOpenChange);
  return (
    <PopoverTrigger
      label={label}
      placement={placement}
      isOpen={open}
      onOpenChange={setOpen}
      trigger={
        <IconButton
          icon={SlidersHorizontal}
          label={label}
          shortcut={shortcut}
          variant={triggerVariant}
          size={triggerSize}
        />
      }
    >
      <DisplayOptionsPanel {...panel} onEscapeClose={() => setOpen(false)} />
    </PopoverTrigger>
  );
}
