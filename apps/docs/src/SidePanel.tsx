// Components / Side panel (PLT-76). The usage page and the "Task side panel" the stories
// share: a tab bar with the panel toggle, the content, and the panel of sections.
import {
  border,
  color,
  PanelToggle,
  radius,
  SidePanel,
  SidePanelProvider,
  size,
  space,
  type,
} from "@vps/ui";
import { type PropsWithChildren } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, StateMatrix, UsagePage } from "./component-page";
import { hairline, textStyle } from "./foundation-page";
import { LabelsSection, TaskSections } from "./PanelSection";

const shell = {
  display: "flex",
  flexDirection: "column",
  boxSizing: "border-box",
  inlineSize: "100%",
  background: color.bg.canvas,
  color: color.text.primary,
} as const;

const tabBar = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space[8],
  padding: `${space[6]} ${space[8]} ${space[6]} ${space[16]}`,
  borderBottom: `${border.width.default} solid ${color.border.subtle}`,
} as const;

const body = { display: "flex", flex: 1, minBlockSize: 0, gap: space[8] } as const;

const content = {
  flex: 1,
  minInlineSize: 0,
  margin: space[8],
  padding: space[24],
  border: hairline,
  borderRadius: radius.panel,
  background: color.bg.surface,
  ...textStyle(type.body),
} as const;

/** A page frame: the tab bar with its toggle, the content and the panel beside it. */
export function PageFrame({
  name,
  height,
  headingLevel,
  onAdd,
  children,
}: PropsWithChildren<{
  /** Names the panel; each panel on a page needs its own. */
  name: string;
  height: string;
  headingLevel?: 2 | 3 | 4;
  onAdd?: () => void;
}>) {
  return (
    <div style={{ ...shell, blockSize: height }}>
      <div style={tabBar}>
        <span style={textStyle(type["body-strong"])}>Reconcile Q3 timesheets</span>
        <PanelToggle />
      </div>
      <div style={body}>
        <div style={content}>{children}</div>
        <SidePanel aria-label={name}>
          <TaskSections headingLevel={headingLevel} onAdd={onAdd} />
        </SidePanel>
      </div>
    </div>
  );
}

export function TaskSidePanelDemo({
  name = "Task details",
  height = "100vh",
  headingLevel,
  onAdd,
}: {
  name?: string;
  height?: string;
  headingLevel?: 2 | 3 | 4;
  onAdd?: () => void;
}) {
  return (
    <SidePanelProvider>
      <PageFrame name={name} height={height} headingLevel={headingLevel} onAdd={onAdd}>
        Match the signed timesheets against the statement of work before the invoice goes
        out.
      </PageFrame>
    </SidePanelProvider>
  );
}

const toggleStates = ["default", "hover", "pressed", "focus-visible"] as const;

export function PanelToggleStateMatrix() {
  return (
    <StateMatrix
      label="Panel toggle states"
      rows={["closed", "open"]}
      rowHeading="Toggle"
      states={toggleStates}
      render={(row, state) =>
        row === "open" ? (
          <PanelToggle label={`Side panel, open, ${state}`} isOpen />
        ) : (
          <SidePanelProvider defaultOpen={false}>
            <PanelToggle label={`Side panel, ${state}`} />
            <SidePanel aria-label={`States: ${state}`}>
              <LabelsSection headingLevel={3} />
            </SidePanel>
          </SidePanelProvider>
        )
      }
    />
  );
}

export function SidePanelPage() {
  return (
    <UsagePage
      title="Side panel"
      summary="A complementary region beside the content that holds a stack of Panel sections and scrolls on its own. The Panel toggle in the tab bar shows and hides it."
      links="Linear ENG-006 §5, §8, §14.2, §14.5, §16 item 6 · PRD-008 §4 · ADR-013 · PLT-33 · PLT-76"
      purposeNote="Use the side panel for the properties of the object on screen. It stays with the page; for an object opened from a list, use the Peek panel."
      purpose={
        <TaskSidePanelDemo
          name="Example task details"
          height={size.panel.peek}
          headingLevel={3}
        />
      }
      anatomy={[
        [
          "Provider",
          "Holds whether the panel is open and joins the toggle to the panel.",
        ],
        [
          "Panel toggle",
          "A circle icon button with a tooltip, aria-expanded and aria-controls. While the panel is open it is bg.pressed with primary text and no visible outline (§22.1).",
        ],
        [
          "Side panel",
          "An aside with an accessible name, size.panel.properties wide, with its own scroll. It has no card of its own.",
        ],
        ["Panel stack", "The Panel sections inside it."],
      ]}
      variantsNote="Open or closed. The state can be controlled with isOpen, or left to the provider."
      variants={
        <SpecimenRow label="starts closed">
          <SidePanelProvider defaultOpen={false}>
            <PanelToggle label="Show details" />
            <SidePanel aria-label="Closed example">
              <LabelsSection headingLevel={3} />
            </SidePanel>
          </SidePanelProvider>
        </SpecimenRow>
      }
      statesNote="Default, hover, pressed and focus-visible of the toggle, closed and open. Hover, pressed and focus-visible are held here for the picture."
      states={<PanelToggleStateMatrix />}
      keyboard={[
        ["Enter or Space on the toggle", "Shows or hides the panel."],
        ["Tab", "Moves through the panel's controls. A hidden panel has none."],
      ]}
      accessibility={[
        "The panel is a complementary landmark with an accessible name.",
        "The toggle keeps one name and says whether the panel is open with aria-expanded; aria-controls points at the panel.",
        "The open toggle has no visible outline: the accepted exception of §22.1. The outline returns with prefers-contrast: more and in forced colours.",
        "A hidden panel is inert and not visible, so it leaves the tab order and the accessibility tree.",
        "Opacity and width change within motion.fast. With reduced motion only the opacity changes.",
        "PRD-008 names no shortcut for the toggle, so the tooltip shows none.",
      ]}
      doItems={[
        "Put the toggle in the tab bar, at the end.",
        "Give each panel on a screen its own name.",
      ]}
      dontItems={[
        "Use the side panel for an object opened from a list; use the Peek panel.",
        "Hide the only way to do something in the panel.",
      ]}
      stylesheets={[stylesheetOf("SidePanel")]}
    />
  );
}
