// Components / Icon button (PLT-59). A circle with an icon, a required name and a
// tooltip (Linear ENG-006 §6, §14.1, §16; PLT-31).
import {
  ChevronDown,
  ChevronUp,
  IconButton,
  ListFilter,
  PanelRight,
  Plus,
  Search,
  X,
} from "@vps/ui";
import { buttonSizes, buttonVariants } from "@vps/ui/internal";
import { stylesheetOf, tokensUsedIn } from "./component-data";
import {
  BulletList,
  Code,
  ComponentPage,
  DoDont,
  Section,
  SimpleTable,
  SpecimenRow,
  Stage,
  StateMatrix,
  TokensUsed,
} from "./component-page";

const noop = () => {};

/** Icon buttons have no loading state, so the matrix has five columns. */
const states = ["default", "hover", "pressed", "focus-visible", "disabled"] as const;

export function IconButtonStateMatrix() {
  return (
    <StateMatrix
      label="Icon button states"
      rows={buttonVariants}
      states={states}
      render={(row, state) => (
        <IconButton
          variant={buttonVariants.find((name) => name === row) ?? "secondary"}
          icon={Plus}
          label="Create task"
          isDisabled={state === "disabled"}
          onPress={noop}
        />
      )}
    />
  );
}

export function IconButtonPage() {
  return (
    <ComponentPage
      title="Icon button"
      summary="A circle with an icon for secondary actions in headers and panels. It always has a name, and the name is its tooltip."
      links="Linear ENG-006 §5, §6, §14.1, §16 · ADR-013 · PLT-31 (icon-first secondary actions) · PLT-29 (shortcuts in the tooltip)"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="Use an icon button for a secondary action whose icon is well known: filter, close, previous and next, display options. A view keeps at most one text button, its primary action."
      >
        <Stage>
          <IconButton icon={ListFilter} label="Filter" />
          <IconButton icon={ChevronUp} label="Previous" shortcut="K" />
          <IconButton icon={ChevronDown} label="Next" shortcut="J" />
          <IconButton icon={PanelRight} label="Toggle panel" variant="ghost" />
          <IconButton icon={X} label="Close" variant="ghost" shortcut="Esc" />
        </Stage>
      </Section>

      <Section
        id="anatomy"
        title="Anatomy"
        note="A circle at the control size, so it is as tall as a button in the same row. The icon takes the colour of its variant."
      >
        <SimpleTable
          label="Anatomy"
          columns={["Part", "What it is"]}
          rows={[
            ["Container", "A circle, size.control.* wide and tall."],
            ["Icon", "From the icon set: size.icon.sm in sm, size.icon.md in md and lg."],
            ["Name", "Required. It is the accessible name and the tooltip text."],
            [
              "Tooltip",
              "Always present: the label, then the shortcut as keycaps when there is one.",
            ],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Variants and sizes"
        note="The same four variants and three sizes as the Button. Outlined (secondary) is the default."
      >
        {buttonVariants.map((variant) => (
          <SpecimenRow key={variant} label={variant}>
            {buttonSizes.map((size) => (
              <IconButton
                key={size}
                variant={variant}
                size={size}
                icon={Search}
                label={`Search, ${size}`}
              />
            ))}
          </SpecimenRow>
        ))}
      </Section>

      <Section
        id="states"
        title="States"
        note="Hover, pressed, focus-visible and disabled. An icon button has no loading state."
      >
        <IconButtonStateMatrix />
      </Section>

      <Section
        id="name"
        title="The name is required"
        note="TypeScript refuses an icon button without a label, and refuses children and an aria-label as well, so there is one way to name it."
      >
        <Code>{`<IconButton icon={ListFilter} label="Filter" shortcut="F" />

// Does not compile: no label.
<IconButton icon={ListFilter} />`}</Code>
      </Section>

      <Section id="keyboard" title="Keyboard">
        <SimpleTable
          label="Keyboard"
          columns={["Key", "Does"]}
          rows={[
            ["Tab", "Moves focus to the button and opens its tooltip at once."],
            ["Space, Enter", "Press the button."],
            ["Escape", "Closes the tooltip. Focus stays on the button."],
          ]}
        />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            "The name comes from the label, so a screen reader announces a button with that name.",
            "The tooltip is also linked as the description while it is open; the shortcut is spoken as words.",
            "The icon takes the label colour and meets 3:1 on its fill in both themes.",
            "The tooltip opens on keyboard focus, not only on hover.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Use a familiar icon and a precise name: Mark all read, not Done.",
            "Put the shortcut in the tooltip.",
            "Keep the text button for the one primary action.",
          ]}
          dontItems={[
            "Use an icon the team has not seen elsewhere.",
            "Leave out the label or hide the name in a title attribute.",
            "Fill a header with text buttons for secondary actions.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed
          uses={tokensUsedIn(stylesheetOf("Button"), stylesheetOf("Tooltip"))}
        />
      </Section>
    </ComponentPage>
  );
}
