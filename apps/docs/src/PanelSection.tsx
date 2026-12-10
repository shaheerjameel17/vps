// Components / Panel section (PLT-76). The usage page, the state matrix and the sections the
// side panel stories share.
import {
  color,
  LabelChip,
  PanelSection,
  PanelStack,
  size,
  space,
  type,
  type LabelChipColor,
} from "@vps/ui";
import { type PropsWithChildren, useState } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage } from "./component-page";
import { styles as base, textStyle } from "./foundation-page";
import { TaskSidePanel } from "./PropertyRow";

/** The app canvas behind the cards, as wide as the properties panel. */
export function SectionFrame({ children }: PropsWithChildren) {
  return (
    <div
      style={{
        inlineSize: size.panel.properties,
        maxInlineSize: "100%",
        boxSizing: "border-box",
        padding: space[8],
        background: color.bg.canvas,
      }}
    >
      {children}
    </div>
  );
}

const labelList = {
  display: "flex",
  flexWrap: "wrap",
  gap: space[6],
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;

const textList = { ...labelList, flexDirection: "column", gap: space[8] } as const;

const muted = { margin: 0, color: color.text.muted, ...textStyle(type.meta) };

export interface SampleLabel {
  name: string;
  color: LabelChipColor;
}

const nextLabels: SampleLabel[] = [
  { name: "Contract", color: "2" },
  { name: "Planning", color: "6" },
  { name: "Audit", color: "4" },
];

/** Labels with a "+" that adds the next sample label. */
export function LabelsSection({
  headingLevel,
  onAdd,
}: {
  headingLevel?: 2 | 3 | 4;
  onAdd?: () => void;
}) {
  const [labels, setLabels] = useState<SampleLabel[]>([{ name: "Finance", color: "7" }]);
  const next = nextLabels.find((label) => !labels.some((one) => one.name === label.name));
  return (
    <PanelSection
      title="Labels"
      headingLevel={headingLevel}
      add={{
        label: "Add label",
        isDisabled: !next,
        onAction: () => {
          if (next) setLabels([...labels, next]);
          onAdd?.();
        },
      }}
    >
      <ul aria-label="Applied labels" style={labelList}>
        {labels.map((label) => (
          <li key={label.name}>
            <LabelChip color={label.color}>{label.name}</LabelChip>
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}

export function SubTasksSection({ headingLevel }: { headingLevel?: 2 | 3 | 4 }) {
  return (
    <PanelSection title="Sub-tasks" defaultExpanded={false} headingLevel={headingLevel}>
      <ul aria-label="Sub-task titles" style={textList}>
        <li>Collect signed timesheets</li>
        <li>Compare with the statement of work</li>
      </ul>
    </PanelSection>
  );
}

export function ActivitySection({ headingLevel }: { headingLevel?: 2 | 3 | 4 }) {
  return (
    <PanelSection title="Activity" headingLevel={headingLevel}>
      <ul aria-label="Recent activity" style={textList}>
        <li>
          Ayesha Khan moved this to In progress
          <p style={muted}>Today</p>
        </li>
        <li>
          Grace Hopper added the label Finance
          <p style={muted}>Yesterday</p>
        </li>
      </ul>
    </PanelSection>
  );
}

/** Properties, Labels, Sub-tasks (closed) and Activity: the sections of a task. */
export function TaskSections({
  headingLevel,
  onAdd,
}: {
  headingLevel?: 2 | 3 | 4;
  onAdd?: () => void;
}) {
  return (
    <>
      <PanelSection title="Properties" headingLevel={headingLevel}>
        <TaskSidePanel />
      </PanelSection>
      <LabelsSection headingLevel={headingLevel} onAdd={onAdd} />
      <SubTasksSection headingLevel={headingLevel} />
      <ActivitySection headingLevel={headingLevel} />
    </>
  );
}

const rows = ["expanded", "collapsed", "with add"] as const;
const states = ["default", "hover", "pressed", "focus-visible"] as const;

function cell(row: string) {
  return (
    <SectionFrame>
      <PanelSection
        title="Labels"
        headingLevel={3}
        defaultExpanded={row !== "collapsed"}
        add={row === "with add" ? { label: "Add label", onAction: () => {} } : undefined}
      >
        <LabelChip color="7">Finance</LabelChip>
      </PanelSection>
    </SectionFrame>
  );
}

export function PanelSectionStateMatrix() {
  return (
    <StateMatrix
      label="Panel section states"
      rows={rows}
      rowHeading="Section"
      states={states}
      target=".vps-panel-section__toggle"
      render={cell}
    />
  );
}

export function PanelSectionPage() {
  return (
    <UsagePage
      title="Panel section"
      summary="A rounded card with a title that collapses it, an optional + button and a body. Side and properties panels are stacks of these."
      links="Linear ENG-006 §5, §8, §14.2, §16 item 6 · ADR-013 · PLT-33 · PLT-76"
      purposeNote="Use a section to group related facts in a panel, so a person can close what they do not need."
      purpose={
        <SectionFrame>
          <PanelStack>
            <LabelsSection headingLevel={3} />
            <SubTasksSection headingLevel={3} />
          </PanelStack>
        </SectionFrame>
      }
      anatomy={[
        [
          "Card",
          "bg.surface with a border.default hairline, radius panel and elevation 1.",
        ],
        [
          "Title",
          "A heading that holds the disclosure button, with a chevron that points down when open and right when closed.",
        ],
        [
          "Add button",
          "An optional + icon button beside the title, with its own name and tooltip. It is not part of the disclosure button.",
        ],
        [
          "Body",
          "Your content: a property list, labels, rows or text. Hidden when closed.",
        ],
        ["Panel stack", "Sections one above another with an 8 px gap."],
      ]}
      variantsNote="A section that starts open or closed, with or without the + button."
      variants={
        <SpecimenRow label="closed, with add">
          <SectionFrame>
            <PanelSection
              title="Relations"
              headingLevel={3}
              defaultExpanded={false}
              add={{ label: "Add relation", onAction: () => {} }}
            >
              <p style={base.note}>No relations yet.</p>
            </PanelSection>
          </SectionFrame>
        </SpecimenRow>
      }
      statesNote="Default, hover, pressed and focus-visible of the title button, open and closed. Hover, pressed and focus-visible are held here for the picture."
      states={<PanelSectionStateMatrix />}
      keyboard={[
        ["Tab", "Moves to the title, then to the + button, then into the open body."],
        ["Enter or Space on the title", "Opens or closes the section."],
        ["Enter or Space on +", "Adds. It does not open or close the section."],
      ]}
      accessibility={[
        "The title is a button inside a heading, with aria-expanded and aria-controls pointing at the body.",
        "The + button has its own accessible name, such as Add label, and a tooltip.",
        "A closed body is hidden from screen readers and the tab order.",
        "The chevron holds 3:1 and the title 4.5:1 in both themes. The card's hairline is decoration; the title names the section.",
        "The chevron turns within motion.fast; with reduced motion it is swapped, not turned.",
      ]}
      doItems={[
        "Use a short noun in sentence case: Properties, Labels.",
        "Name the + after what it adds: Add label.",
        "Open the sections people read first.",
      ]}
      dontItems={[
        "Put a section inside a section.",
        "Put the + inside the title button.",
        "Hide the only way to do something in a closed section.",
      ]}
      stylesheets={[stylesheetOf("PanelSection")]}
    />
  );
}
