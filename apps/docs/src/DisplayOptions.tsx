// Patterns / Display options (Linear ENG-006 §14.3, §16.8, §19.4, §19.7; PLT-35, PLT-51).
import { color, DisplayOptions, space, type Key } from "@vps/ui";
import { DisplayOptionsPanel, PopoverSurface } from "@vps/ui/internal";
import { useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

export const groupingOptions = [
  { id: "status", label: "Status" },
  { id: "priority", label: "Priority" },
  { id: "assignee", label: "Assignee" },
  { id: "none", label: "No grouping" },
] as const;

export const subGroupingOptions = [
  { id: "none", label: "No sub-grouping" },
  { id: "priority", label: "Priority" },
  { id: "assignee", label: "Assignee" },
] as const;

export const orderingOptions = [
  { id: "priority", label: "Priority" },
  { id: "due", label: "Due date" },
  { id: "updated", label: "Updated" },
  { id: "title", label: "Title" },
] as const;

export const propertyItems = [
  { id: "priority", label: "Priority" },
  { id: "status", label: "Status" },
  { id: "labels", label: "Labels" },
  { id: "due", label: "Due date" },
  { id: "assignee", label: "Assignee" },
  { id: "estimate", label: "Estimate" },
] as const;

export function LiveDisplayOptions({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [layout, setLayout] = useState<Key>("list");
  const [grouping, setGrouping] = useState<Key | null>("status");
  const [subGrouping, setSubGrouping] = useState<Key | null>("none");
  const [ordering, setOrdering] = useState<Key | null>("priority");
  const [showEmptyGroups, setShowEmptyGroups] = useState(false);
  const [showSubTasks, setShowSubTasks] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [properties, setProperties] = useState<Set<string>>(
    () => new Set(["priority", "labels", "due", "assignee"]),
  );

  const handleReset = () => {
    setLayout("list");
    setGrouping("status");
    setSubGrouping("none");
    setOrdering("priority");
    setShowEmptyGroups(false);
    setShowSubTasks(true);
    setShowCompleted(false);
    setProperties(new Set(["priority", "labels", "due", "assignee"]));
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space["12"],
      }}
    >
      <span style={{ color: color.text.secondary }} data-testid="display-summary">
        Layout: {layout} · Grouping: {grouping ?? "none"} · Ordering: {ordering ?? "none"}{" "}
        · Properties: {properties.size}
      </span>
      <DisplayOptions
        defaultOpen={defaultOpen}
        shortcut="Shift+V"
        selectedLayoutKey={layout}
        onLayoutSelectionChange={setLayout}
        groupingOptions={groupingOptions}
        selectedGroupingKey={grouping}
        onGroupingSelectionChange={setGrouping}
        subGroupingOptions={subGroupingOptions}
        selectedSubGroupingKey={subGrouping}
        onSubGroupingSelectionChange={setSubGrouping}
        orderingOptions={orderingOptions}
        selectedOrderingKey={ordering}
        onOrderingSelectionChange={setOrdering}
        toggles={[
          {
            id: "empty-groups",
            label: "Show empty groups",
            isSelected: showEmptyGroups,
            onChange: setShowEmptyGroups,
          },
          {
            id: "sub-tasks",
            label: "Show sub-tasks",
            isSelected: showSubTasks,
            onChange: setShowSubTasks,
          },
          {
            id: "completed",
            label: "Show completed",
            isSelected: showCompleted,
            onChange: setShowCompleted,
          },
        ]}
        properties={propertyItems}
        selectedPropertyKeys={properties}
        onPropertySelectionChange={setProperties}
        onReset={handleReset}
      />
    </div>
  );
}

export function DisplayOptionsPage() {
  return (
    <UsagePage
      title="Display options"
      summary="Non-modal popover opened from the View toolbar's SlidersHorizontal button. Holds the List / Board layout switcher (customizable via layouts), grouping, sub-grouping and ordering selects, view toggles, and selectable display-property pills (ENG-006 §16.8, §20.4, PLT-35)."
      links="ENG-006 §14.3, §16.8, §19.4, §19.5, §19.7 · ADR-013 · PLT-35 · PLT-51"
      purposeNote="Open the popover from the circle icon button; Escape closes it and returns focus to the trigger. All state is controlled with the §19.7 prop vocabulary."
      purpose={<LiveDisplayOptions />}
      anatomy={[
        ["Trigger", "Circle IconButton (SlidersHorizontal) opening a non-modal Popover."],
        [
          "Layout toggle",
          "SegmentedControl layout switcher (List / Board by default; pass layouts to customize).",
        ],
        [
          "Grouping & ordering",
          "Labelled Select controls for Grouping, Sub-grouping, and Ordering.",
        ],
        ["View toggles", "Immediate boolean Switch controls for view presentation."],
        [
          "Display properties",
          "Multi-select SelectionChipGroup pills with a leading check icon cue.",
        ],
      ]}
      variantsNote="Full popover anatomy shown statically inside PopoverSurface so every section is inspectable across Light/Dark and Comfortable/Compact."
      variants={
        <SpecimenRow label="Open popover content">
          <PopoverSurface>
            <DisplayOptionsPanel
              defaultSelectedLayoutKey="list"
              groupingOptions={groupingOptions}
              defaultSelectedGroupingKey="status"
              subGroupingOptions={subGroupingOptions}
              defaultSelectedSubGroupingKey="none"
              orderingOptions={orderingOptions}
              defaultSelectedOrderingKey="priority"
              toggles={[
                {
                  id: "empty-groups",
                  label: "Show empty groups",
                  defaultSelected: false,
                },
                {
                  id: "sub-tasks",
                  label: "Show sub-tasks",
                  defaultSelected: true,
                },
              ]}
              properties={propertyItems}
              defaultSelectedPropertyKeys={new Set(["priority", "labels", "due"])}
              onReset={() => {}}
            />
          </PopoverSurface>
        </SpecimenRow>
      }
      statesNote="Minimal layout-only or toggles-only configurations omit unused sections and hairline dividers automatically."
      states={
        <SpecimenRow label="Compact subset (layout + ordering + properties)">
          <PopoverSurface>
            <DisplayOptionsPanel
              defaultSelectedLayoutKey="board"
              orderingOptions={orderingOptions}
              defaultSelectedOrderingKey="due"
              properties={propertyItems.slice(0, 4)}
              defaultSelectedPropertyKeys={new Set(["priority", "due"])}
            />
          </PopoverSurface>
        </SpecimenRow>
      }
      keyboard={[
        ["Enter / Space", "Opens the Display options popover from its trigger."],
        [
          "Arrow Left / Right",
          "Switches between the configured layout options inside the layout group.",
        ],
        ["Tab", "Moves through layout, selects, switches, property pills, and reset."],
        ["Space", "Toggles the focused switch or display-property chip."],
        ["Escape", "Closes the popover and returns focus to the trigger."],
      ]}
      accessibility={[
        "The layout switcher is a horizontal radiogroup ('Layout'); ArrowLeft / ArrowRight change layout in one tab stop.",
        "Every select, switch, and chip group carries an explicit accessible label.",
        "Display-property chips use SelectionChipGroup, adding a leading check icon on selected chips so state is never colour alone.",
        "Escape closes the popover and returns focus to the Display options trigger button.",
      ]}
      doItems={[
        "Open DisplayOptions from the ViewToolbar's circle icon button instead of placing layout switchers in the header.",
        "Label every select (Grouping, Sub-grouping, Ordering) and keep switches for immediate boolean view settings.",
        "Use Display property chips with SelectionChipGroup so selected fields show a leading check mark.",
      ]}
      dontItems={[
        "Do not put destructive actions or data-mutating forms inside Display options — it controls view presentation only.",
        "Do not make the popover modal with a scrim (ENG-006 §19.4: general popovers are non-modal).",
      ]}
      stylesheets={[
        stylesheetOf("DisplayOptions"),
        stylesheetOf("Popover"),
        stylesheetOf("Select"),
        stylesheetOf("Switch"),
        stylesheetOf("SelectionChip"),
      ]}
    />
  );
}
