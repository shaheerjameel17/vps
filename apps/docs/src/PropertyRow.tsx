// Components / Property row (PLT-70). The usage page, the state matrix and the realistic
// "Task side panel" the stories share.
import { day } from "./day";
import {
  Avatar,
  color,
  DateChip,
  FolderKanban,
  Icon,
  LabelChip,
  PriorityIcon,
  priorityLabels,
  priorities,
  PropertyList,
  PropertyRow,
  radius,
  size,
  space,
  TaskStatusIcon,
  taskStatusLabels,
  taskStatuses,
  formatChipDate,
  dateChipName,
  dateChipTone,
  type LabelChipColor,
  type Priority,
  type PropertyOption,
  type TaskStatus,
  type BusinessDate,
} from "@vps/ui";
import { Fragment, type PropsWithChildren, useState } from "react";
import { stylesheetOf } from "./component-data";
import { docsToday } from "./DateChip";
import { SpecimenRow, StateMatrix, UsagePage } from "./component-page";
import { hairline } from "./foundation-page";

/** The properties panel is a card, as wide as the panel token (§13.4). */
export function PanelFrame({
  children,
  width = size.panel.properties,
}: PropsWithChildren<{ width?: string }>) {
  return (
    <div
      style={{
        inlineSize: width,
        maxInlineSize: "100%",
        boxSizing: "border-box",
        padding: `${space[16]} ${space[16]}`,
        border: hairline,
        borderRadius: radius.panel,
        background: color.bg.surface,
      }}
    >
      {children}
    </div>
  );
}

export const people = ["Ayesha Khan", "Ada Lovelace", "Grace Hopper", "Priya Raman"];

const statusOptions: PropertyOption[] = taskStatuses.map((id) => ({
  id,
  label: taskStatusLabels[id],
}));
const priorityOptions: PropertyOption[] = priorities.map((id) => ({
  id,
  label: priorityLabels[id],
}));
const personOptions: PropertyOption[] = people.map((name) => ({ id: name, label: name }));
const estimateOptions: PropertyOption[] = ["1", "2", "3", "5", "8"].map((points) => ({
  id: points,
  label: `${points} points`,
}));
const labelOptions: { id: string; label: string; color: LabelChipColor }[] = [
  { id: "finance", label: "Finance", color: "7" },
  { id: "contract", label: "Contract", color: "2" },
  { id: "planning", label: "Planning", color: "6" },
];
/** Dates a person can move the due date to, counted from `docsToday`. */
const dueOptions: PropertyOption[] = [
  { id: "2026-12-10", label: "Tomorrow" },
  { id: "2026-12-16", label: "Next week" },
  { id: "2026-12-31", label: "End of year" },
];

/** What the date chip says, in words: "Due 11 Dec, soon". The editable button's name ends with it. */
const dueName = (date: BusinessDate) =>
  dateChipName(formatChipDate(date, docsToday), dateChipTone(date, docsToday));

export function TaskSidePanel({
  onChange,
}: {
  onChange?: (property: string, id: string) => void;
}) {
  const [status, setStatus] = useState<TaskStatus>("in_progress");
  const [priority, setPriority] = useState<Priority>("high");
  const [assignee, setAssignee] = useState("Ayesha Khan");
  const [due, setDue] = useState(day("2026-12-11"));
  const [label, setLabel] = useState("finance");
  const [estimate, setEstimate] = useState<string | null>(null);
  const chosenLabel = labelOptions.find((option) => option.id === label);
  const set =
    <T extends string>(property: string, setter: (value: T) => void) =>
    (id: string) => {
      setter(id as T);
      onChange?.(property, id);
    };
  return (
    <PropertyList aria-label="Task properties">
      <PropertyRow
        label="Status"
        value={taskStatusLabels[status]}
        leading={<TaskStatusIcon status={status} decorative />}
        options={statusOptions}
        selectedKey={status}
        onSelectionChange={set<TaskStatus>("status", setStatus)}
      />
      <PropertyRow
        label="Priority"
        value={priorityLabels[priority]}
        leading={<PriorityIcon priority={priority} decorative />}
        options={priorityOptions}
        selectedKey={priority}
        onSelectionChange={set<Priority>("priority", setPriority)}
      />
      <PropertyRow
        label="Assignee"
        value={assignee}
        leading={<Avatar name={assignee} decorative />}
        options={personOptions}
        selectedKey={assignee}
        onSelectionChange={set("assignee", setAssignee)}
      />
      <PropertyRow
        label="Project"
        value="Harbour audit extension"
        leading={<Icon icon={FolderKanban} size="md" color="muted" />}
      />
      <PropertyRow
        label="Due date"
        valueText={dueName(due)}
        options={dueOptions}
        selectedKey={due}
        onSelectionChange={set("due", (id: string) => setDue(day(id)))}
      >
        <DateChip date={due} today={docsToday} />
      </PropertyRow>
      <PropertyRow
        label="Labels"
        valueText={chosenLabel?.label}
        options={labelOptions}
        selectedKey={label}
        onSelectionChange={set("label", setLabel)}
      >
        {chosenLabel ? (
          <LabelChip color={chosenLabel.color}>{chosenLabel.label}</LabelChip>
        ) : null}
      </PropertyRow>
      <PropertyRow
        label="Estimate"
        value={estimate ? `${estimate} points` : undefined}
        options={estimateOptions}
        selectedKey={estimate}
        onSelectionChange={set("estimate", setEstimate)}
      />
    </PropertyList>
  );
}

const rowVariants = [
  "read-only",
  "editable",
  "avatar",
  "chip",
  "empty",
  "long value",
] as const;

const longValue =
  "Prepare the utilisation summary for the Monday leadership review, with the bench forecast";

function cell(variant: string, state: string) {
  const none = () => undefined;
  switch (variant) {
    case "read-only":
      return <PropertyRow label="Project" value="Harbour audit extension" />;
    case "avatar":
      return (
        <PropertyRow
          label="Assignee"
          value="Ayesha Khan"
          leading={<Avatar name="Ayesha Khan" decorative />}
          options={personOptions}
          selectedKey="Ayesha Khan"
          isDisabled={state === "disabled"}
        />
      );
    case "chip":
      return (
        <PropertyRow
          label="Due date"
          valueText={dueName(day("2026-12-11"))}
          options={dueOptions}
          isDisabled={state === "disabled"}
        >
          <DateChip date={day("2026-12-11")} today={docsToday} />
        </PropertyRow>
      );
    case "empty":
      return (
        <PropertyRow
          label="Estimate"
          options={estimateOptions}
          onSelectionChange={none}
          isDisabled={state === "disabled"}
        />
      );
    case "long value":
      return (
        <PropertyRow
          label="Project"
          value={longValue}
          options={[{ id: "a", label: longValue }]}
          selectedKey="a"
          isDisabled={state === "disabled"}
        />
      );
    default:
      return (
        <PropertyRow
          label="Status"
          value="In progress"
          leading={<TaskStatusIcon status="in_progress" decorative />}
          options={statusOptions}
          selectedKey="in_progress"
          isDisabled={state === "disabled"}
        />
      );
  }
}

const rowStates = ["default", "hover", "pressed", "focus-visible", "disabled"] as const;

export function PropertyRowStateMatrix() {
  return (
    <StateMatrix
      label="Property row states"
      rows={rowVariants}
      rowHeading="Row"
      states={rowStates}
      target=".vps-property-row__button"
      render={(variant, state) => (
        <PanelFrame>
          <PropertyList aria-label={`States: ${variant}, ${state}`}>
            {cell(variant, state)}
          </PropertyList>
        </PanelFrame>
      )}
    />
  );
}

export function PropertyRowPage() {
  return (
    <UsagePage
      title="Property row"
      summary="One fact about an object in the side panel: a muted label and a value. The list is a description list. Read-only rows take no focus; editable rows are one button that opens a menu, named by the label and the value."
      links="Linear ENG-006 §6, §8, §13.4, §16 · ADR-013 · PLT-60 · PLT-64 · PLT-70"
      purposeNote="Use a property row for the properties panel of a task, a project or a person. Open the Task side panel story for the full composition, in either theme and either density."
      purpose={
        <PanelFrame>
          <TaskSidePanel />
        </PanelFrame>
      }
      anatomy={[
        [
          "Property list",
          "A dl with an accessible name. Each row is a div holding one dt and one dd, which HTML allows inside a dl.",
        ],
        [
          "Label",
          "The dt: muted text in a fixed column, about 120 px wide (§13.4), one line, cut with an ellipsis. The width is derived from the spacing tokens until ENG-006 names one.",
        ],
        [
          "Value",
          "The dd: text, an avatar with a name, a status or priority glyph with its label, a label chip, a date chip, or nothing. It takes the rest of the row and truncates; the whole text is in the title attribute.",
        ],
        ["Empty value", "A dash for the eye and the word None for assistive technology."],
        [
          "Editable value",
          "One button around the value, with no chevron. Hover fills it, pressed and an open menu fill it more, and focus shows the ring. It opens a Menu with one choice selected.",
        ],
        ["Read-only value", "Plain content: no button, no tab stop, no hover fill."],
      ]}
      variantsNote="A read-only row, an editable row, an avatar with a name, a chip, an empty value and a long value."
      variants={
        <SpecimenRow label="rows">
          <PanelFrame>
            <PropertyList aria-label="Row variants">
              {rowVariants.map((variant) => (
                <Fragment key={variant}>{cell(variant, "default")}</Fragment>
              ))}
            </PropertyList>
          </PanelFrame>
        </SpecimenRow>
      }
      statesNote="Default, hover, pressed, focus-visible and disabled for each kind of value. The states belong to the editable button; a read-only row stays as it is. Hover, pressed and focus-visible are held here for the picture."
      states={<PropertyRowStateMatrix />}
      keyboard={[
        ["Tab", "Moves to the next editable value. Read-only values are skipped."],
        ["Enter or Space", "Opens the menu of the focused value."],
        ["Arrow Down and Arrow Up", "Move between the choices of the open menu."],
        ["Enter", "Chooses the focused choice and closes the menu."],
        ["Type a letter", "Moves to the next choice that starts with it."],
        ["Escape", "Closes the menu and returns focus to the value."],
      ]}
      accessibility={[
        "The list is a dl: each label is a dt and each value a dd, so a screen reader pairs them.",
        "An editable value is a button named by its label and its value, such as Assignee: Ayesha Khan, so it says what it changes. For a chip or a date, give valueText, the words of the value.",
        "An empty editable value is named Estimate: None, and an empty read-only value reads None.",
        "A long value is cut for the eye only. The text is in the page, so a screen reader reads all of it.",
        "Colour is never the only signal: a status or a priority has its glyph and its word.",
        "Text holds 4.5:1 and glyphs and focus rings 3:1 on every fill, in both themes. Touch screens get a 44 px row.",
      ]}
      doItems={[
        "Give every glyph or chip value a word, in value or valueText.",
        "Keep the label short and in sentence case.",
        "Leave a value empty rather than writing 'None' or a dash yourself.",
        "Use the same menu the rest of the product uses for choices.",
      ]}
      dontItems={[
        "Add a chevron to say a value is editable; hover and focus say it.",
        "Put a read-only value in the tab order.",
        "Use the accent for the label or the value.",
        "Wrap a long value onto a second line.",
      ]}
      stylesheets={[stylesheetOf("PropertyRow")]}
    />
  );
}
