// Components / Popover (PLT-64). The one floating surface that Select, Menu and submenus
// share, and a general popover for anything else.
import { Button, PopoverTrigger, space } from "@vps/ui";
import { PopoverSurface } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

export const placements = ["bottom start", "bottom end", "top start", "end top"] as const;

/** What a general popover holds in the docs: a few words and a button. */
export function PopoverBody() {
  return (
    <div style={{ display: "grid", gap: space["8"], justifyItems: "start" }}>
      <span>Reminders go to everyone on the task.</span>
      <Button size="sm" variant="ghost">
        Change who is reminded
      </Button>
    </div>
  );
}

/** The surface in the page, with the content it usually holds. */
export function PopoverSurfaceSpecimen() {
  return (
    <PopoverSurface>
      <div style={{ padding: space["8"] }}>
        <PopoverBody />
      </div>
    </PopoverSurface>
  );
}

export function PopoverPage() {
  return (
    <UsagePage
      title="Popover"
      summary="A small card that floats beside the control that opened it. Select, Menu and submenus use the same card; a general popover puts anything in it."
      links="Linear ENG-006 §5 (elevation, motion), §7, §8, §14.3 · ADR-013 · PLT-60 (Select's popover moved here)"
      purposeNote="Use a popover for a short piece of content or a small form that belongs to one control. For a list of actions use a menu, for one choice use a select, and for anything that must stop the user use a dialog."
      purpose={
        <PopoverTrigger trigger={<Button>Reminders</Button>} label="Reminders">
          <PopoverBody />
        </PopoverTrigger>
      }
      anatomy={[
        [
          "Surface",
          "An opaque bg.overlay card with a hairline, elevation 2, radius card and 4 px padding. No blur and no translucency. In Dark the shadow is transparent, so the hairline and the lighter surface carry the edge.",
        ],
        [
          "Gap",
          "The space.4 token between the trigger and the card, read as a number for the positioning.",
        ],
        [
          "Content",
          "Anything: a list, a menu or a dialog with text and buttons. The general popover wraps its content in a non-modal dialog with an accessible name.",
        ],
        ["Motion", "Fades in and out with motion.fast. It never moves or scales."],
      ]}
      variantsNote="The surface in the page, and where the card opens: below the trigger, aligned to its start or end, above it, or beside it. It flips when there is no room."
      variants={
        <>
          <SpecimenRow label="surface">
            <PopoverSurfaceSpecimen />
          </SpecimenRow>
          <SpecimenRow label="placement">
            {placements.map((placement) => (
              <PopoverTrigger
                key={placement}
                trigger={<Button size="sm">{placement}</Button>}
                label={`Reminders, ${placement}`}
                placement={placement}
              >
                <PopoverBody />
              </PopoverTrigger>
            ))}
          </SpecimenRow>
        </>
      }
      statesNote="A popover is closed or open; it has no other state of its own. The open card is the Open story, and the content decides its hover and focus."
      states={
        <SpecimenRow label="open">
          <PopoverSurfaceSpecimen />
        </SpecimenRow>
      }
      keyboard={[
        ["Enter, Space", "On the trigger: open the popover and move focus into it."],
        ["Tab, Shift+Tab", "Move between the controls inside the popover."],
        ["Escape", "Closes the popover; focus returns to the trigger."],
      ]}
      accessibility={[
        "The popover is a dialog with an accessible name, opened from a button that has aria-haspopup and aria-expanded.",
        "It is not modal: there is no scrim, and focus is not trapped. A click outside closes it.",
        "Focus returns to the trigger when it closes.",
        "Text on the card is text.primary on bg.overlay: 4.5:1 in both themes.",
        "The fade respects reduced motion; no content moves.",
      ]}
      doItems={[
        "Keep the content short, and give the dialog a name that says what it holds.",
        "Open it from a button, and keep that button visible while it is open.",
        "Put the primary choice first in the tab order.",
      ]}
      dontItems={[
        "Put a long form or a task that needs a decision in a popover; use a dialog.",
        "Stack popovers more than one level; use a submenu for menus.",
        "Rely on the shadow to show the edge: in Dark it is the hairline and the surface.",
      ]}
      stylesheets={[stylesheetOf("Popover")]}
    />
  );
}
