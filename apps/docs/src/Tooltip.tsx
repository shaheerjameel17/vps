// Components / Tooltip (PLT-59). A light bubble with a label and optional keycaps
// (Linear ENG-006 §14.3, §16; PLT-29).
import { Button, IconButton, Plus, Search, space, Tooltip } from "@vps/ui";
import { OpenTooltips } from "@vps/ui/internal";
import { stylesheetOf, tokensUsedIn } from "./component-data";
import {
  BulletList,
  Code,
  ComponentPage,
  DoDont,
  Section,
  SimpleTable,
  SpecimenRow,
  TokensUsed,
} from "./component-page";

const placements = ["top", "bottom", "start", "end"] as const;

/** Each bubble is held open so the page shows it; real tooltips open on hover or focus. */
export function TooltipOpenMatrix() {
  return (
    <OpenTooltips>
      <div
        data-tooltip-matrix
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: space["64"],
          padding: space["64"],
        }}
      >
        {placements.map((placement) => (
          <div key={placement} style={{ display: "grid", placeItems: "center" }}>
            <IconButton
              icon={Plus}
              label="Create task"
              shortcut="C"
              tooltipPlacement={placement}
            />
          </div>
        ))}
      </div>
    </OpenTooltips>
  );
}

/** Six weeks of free hours: the parts of a number, one week to a row. */
export const freeWeeks = [
  { label: "Week of 7 Dec", value: "32 h capacity − 20 h committed = 12 h free" },
  { label: "Week of 14 Dec", value: "40 h capacity − 32 h committed = 8 h free" },
  { label: "Week of 21 Dec", value: "24 h capacity − 24 h committed = 0 h free" },
  { label: "Week of 28 Dec", value: "32 h capacity − 8 h committed = 24 h free" },
  { label: "Week of 4 Jan", value: "40 h capacity − 36 h committed = 4 h free" },
  { label: "Week of 11 Jan", value: "40 h capacity − 40 h committed = 0 h free" },
] as const;

export function TooltipPage() {
  return (
    <ComponentPage
      title="Tooltip"
      summary="A small light bubble that names a control and shows its shortcut. It appears on hover after a short delay and on keyboard focus at once."
      links="Linear ENG-006 §5 (motion), §14.3, §16 · ADR-013 · PLT-29 (shortcuts appear in the tooltip) · pulled forward from PLT-46"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="A tooltip names or explains a control; it never holds anything the user must read or click. Every icon button has one. A text button gets one only to show its shortcut."
      >
        <SpecimenRow label="icon button">
          <OpenTooltips>
            <IconButton icon={Search} label="Search" shortcut="/" />
          </OpenTooltips>
        </SpecimenRow>
      </Section>

      <Section
        id="anatomy"
        title="Anatomy"
        note="Label, then keycaps. Light surface, hairline, elevation 2. Never a dark tooltip."
      >
        <SimpleTable
          label="Anatomy"
          columns={["Part", "What it is"]}
          rows={[
            ["Bubble", "bg.overlay, a hairline, radius.control, elevation 2."],
            ["Label", "type.label, one line, sentence case."],
            [
              "Keycaps",
              "Optional. Geist Mono on bg.subtle; a sequence reads 'G then P'.",
            ],
            ["Gap", "A space token between the bubble and its trigger."],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Placements"
        note="Top by default. The bubble flips to the opposite side when there is no room."
      >
        <TooltipOpenMatrix />
      </Section>

      <Section
        id="states"
        title="States"
        note="Closed, opening, open and closing. React Aria writes data-entering and data-exiting; the stylesheet fades the bubble with the fast token and moves it a little. With reduced motion it only fades."
      >
        <SimpleTable
          label="Tooltip states"
          columns={["State", "How it happens"]}
          rows={[
            ["Closed", "The trigger is neither hovered nor focused."],
            [
              "Open by hover",
              "After the short delay; a second tooltip soon after opens at once.",
            ],
            ["Open by focus", "At once, on keyboard focus."],
            ["Closing", "Pointer or focus leaves, or Escape is pressed."],
          ]}
        />
      </Section>

      <Section id="example" title="With a text button">
        <Code>{`<Tooltip label="Create task" shortcut="C">
  <Button variant="primary">Create task</Button>
</Tooltip>`}</Code>
        <SpecimenRow label="try it">
          <Tooltip label="Create task" shortcut="C">
            <Button variant="primary">Create task</Button>
          </Tooltip>
        </SpecimenRow>
      </Section>

      <Section
        id="rows"
        title="With rows"
        note="For a number that needs explaining: a label, then a few rows of label and value with figures that line up. It is read as the trigger's description, row by row, and still holds nothing to press."
      >
        <Code>{`<Tooltip label="Free in the next 6 weeks" rows={weeks}>
  <Button variant="ghost">48 h free</Button>
</Tooltip>`}</Code>
        <SpecimenRow label="try it">
          <Tooltip label="Free in the next 6 weeks" rows={freeWeeks}>
            <Button variant="ghost">48 h free</Button>
          </Tooltip>
        </SpecimenRow>
      </Section>

      <Section id="keyboard" title="Keyboard">
        <SimpleTable
          label="Keyboard"
          columns={["Key", "Does"]}
          rows={[
            ["Tab", "Focuses the trigger and opens the tooltip at once."],
            ["Escape", "Closes the tooltip; focus stays on the trigger."],
            ["Shift + Tab", "Moves on, and the tooltip closes."],
          ]}
        />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            "role tooltip, linked to its trigger as the description while it is open.",
            "Opens on keyboard focus as well as hover, and closes on Escape (WCAG 1.4.13).",
            "It holds no controls, so the pointer need not reach it.",
            "Shortcuts are spoken as words, such as 'Command K', not as glyphs.",
            "Reduced motion removes the movement and keeps a fade within the fast token.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Keep the label short and in sentence case.",
            "Show the shortcut as keycaps beside the label.",
            "Use it on every icon button.",
          ]}
          dontItems={[
            "Put a link, button or required information in a tooltip.",
            "Use a dark bubble.",
            "Repeat the visible label of a text button.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed
          uses={tokensUsedIn(stylesheetOf("Tooltip"), stylesheetOf("Keycap"))}
        />
      </Section>
    </ComponentPage>
  );
}
