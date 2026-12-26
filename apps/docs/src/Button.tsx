// Components / Button (PLT-59). Purpose, anatomy, variants, states, keyboard,
// accessibility, do and don't, tokens used (Linear ENG-006 §6).
import { ChevronRight, Button, Plus, Tooltip, Trash2 } from "@vps/ui";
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
  type MatrixState,
} from "./component-page";

const noop = () => {};

/** One button in a row and state of the matrix. */
function cell(row: string, state: MatrixState) {
  const variant = buttonVariants.find((name) => name === row) ?? "secondary";
  return (
    <Button
      variant={variant}
      isDisabled={state === "disabled"}
      isPending={state === "loading"}
      onPress={noop}
    >
      {variant === "danger" ? "Delete" : "Create task"}
    </Button>
  );
}

export function ButtonStateMatrix() {
  return <StateMatrix label="Button states" rows={buttonVariants} render={cell} />;
}

export function ButtonPage() {
  return (
    <ComponentPage
      title="Button"
      summary="The control for an action. A view has one primary button at most; every other action is a quieter variant or an icon button."
      links="Linear ENG-006 §6, §13.4, §14.1, §16 · ADR-013 · PLT-29 (no shortcut on the button) · PLT-31 (one text button per view)"
    >
      <Section
        id="purpose"
        title="Purpose"
        note="Use a button to start an action: create, save, confirm, delete. Use a link to go somewhere. Pair the primary action with secondary and ghost buttons, and keep the danger variant for actions that remove or cannot be undone."
      >
        <Stage>
          <Button variant="primary" iconStart={Plus}>
            Create task
          </Button>
          <Button variant="secondary">Cancel</Button>
        </Stage>
      </Section>

      <Section
        id="anatomy"
        title="Anatomy"
        note="A pill with a flat fill. The label is body-strong. Icons are optional, one on each side, and take the colour of the label."
      >
        <SimpleTable
          label="Anatomy"
          columns={["Part", "What it is"]}
          rows={[
            [
              "Container",
              "A pill at a size.control.* height. Secondary is bg.subtle with a border.subtle hairline (§22.2).",
            ],
            [
              "Icon start, icon end",
              "Optional. size.icon.sm in the sm button, size.icon.md in md and lg.",
            ],
            ["Label", "Sentence case, one line, body-strong."],
            ["Spinner", "Replaces the label while loading; the width does not change."],
          ]}
        />
      </Section>

      <Section
        id="variants"
        title="Variants and sizes"
        note="Four variants, three sizes. The accent appears only on the primary variant, the single primary action in a view."
      >
        {buttonVariants.map((variant) => (
          <SpecimenRow key={variant} label={variant}>
            {buttonSizes.map((size) => (
              <Button key={size} variant={variant} size={size}>
                {size}
              </Button>
            ))}
          </SpecimenRow>
        ))}
        <SpecimenRow label="icon start">
          <Button variant="primary" iconStart={Plus}>
            Create task
          </Button>
          <Button variant="secondary" iconStart={Plus}>
            Add filter
          </Button>
        </SpecimenRow>
        <SpecimenRow label="icon end">
          <Button variant="secondary" iconEnd={ChevronRight}>
            Next
          </Button>
          <Button variant="danger" iconStart={Trash2}>
            Delete
          </Button>
        </SpecimenRow>
      </Section>

      <Section
        id="states"
        title="States"
        note="Hover, pressed, focus-visible, disabled and loading. React Aria sets the state attributes and the stylesheet reads them. Hover, pressed and focus-visible are held here for the picture."
      >
        <ButtonStateMatrix />
      </Section>

      <Section
        id="shortcut"
        title="Shortcuts"
        note="A button never shows a shortcut. Wrap it in a tooltip, and the keycaps appear on hover and focus (PLT-29)."
      >
        <Stage>
          <Tooltip label="Create task" shortcut="C">
            <Button variant="primary" iconStart={Plus}>
              Create task
            </Button>
          </Tooltip>
        </Stage>
        <Code>{`<Tooltip label="Create task" shortcut="C">
  <Button variant="primary" iconStart={Plus}>Create task</Button>
</Tooltip>`}</Code>
      </Section>

      <Section id="keyboard" title="Keyboard">
        <SimpleTable
          label="Keyboard"
          columns={["Key", "Does"]}
          rows={[
            [
              "Tab",
              "Moves focus to the button. A disabled button is skipped; a loading one keeps focus.",
            ],
            ["Space", "Presses the button when the key is released."],
            ["Enter", "Presses the button."],
            ["Shift + Tab", "Moves focus to the previous control."],
          ]}
        />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <BulletList
          items={[
            "A real button element, so it works with every assistive technology.",
            "The focus ring is the focus token with its offset; focus is never shown by colour alone.",
            "Loading keeps the button focusable and disabled for presses, and announces the button and 'Loading'.",
            "Text on every variant meets 4.5:1 in both themes, checked in the contrast table of the pull request.",
            "Targets meet the desktop minimum at every size, and size.touch on a touch screen.",
          ]}
        />
      </Section>

      <Section id="do-dont" title="Do and don't">
        <DoDont
          doItems={[
            "Use one primary button per view.",
            "Write the label as a verb: Create task, Save, Delete.",
            "Show the shortcut in a tooltip.",
            "Use danger only for removal.",
          ]}
          dontItems={[
            "Put two primary buttons side by side.",
            "Show a shortcut hint on the button.",
            "Use a button to navigate; use a link.",
            "Change the width while loading; the spinner replaces the label in place.",
          ]}
        />
      </Section>

      <Section id="tokens" title="Tokens used">
        <TokensUsed uses={tokensUsedIn(stylesheetOf("Button"))} />
      </Section>
    </ComponentPage>
  );
}
