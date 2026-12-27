// Components / Status stepper (Linear ENG-006 §23.1; PLT-142).
import { StatusStepper } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

export const timesheetSteps = [
  { id: "open", label: "Open" },
  { id: "submitted", label: "Submitted" },
  { id: "approved", label: "Approved" },
] as const;

export function StatusStepperPage() {
  return (
    <UsagePage
      title="Status stepper"
      summary="The named steps an object goes through, in order, with the one it is in marked. It shows the status and changes nothing."
      links="Linear ENG-006 §8, §23.1 · PLT-142"
      purposeNote="Use it where the order of the steps helps: a timesheet that is open, then submitted, then approved. For a status on its own, use a status label."
      purpose={
        <StatusStepper
          aria-label="Timesheet status"
          steps={timesheetSteps}
          currentStep="submitted"
        />
      }
      anatomy={[
        ["Step", "A mark and a name, and an optional short fact under the name."],
        [
          "Mark",
          "A tick for a step that is done, a dot for the current one, a ring after.",
        ],
        ["Line", "Joins a step to the one before it. The steps wrap when it is narrow."],
      ]}
      variantsNote="With a fact under a step, such as the day it happened."
      variants={
        <StatusStepper
          aria-label="Timesheet status, with days"
          steps={[
            { id: "open", label: "Open" },
            { id: "submitted", label: "Submitted", description: "Fri 11 Dec" },
            { id: "approved", label: "Approved", description: "by Mon 14 Dec" },
          ]}
          currentStep="submitted"
        />
      }
      statesNote="Each step in turn as the current one."
      states={
        <>
          {timesheetSteps.map(({ id, label }) => (
            <SpecimenRow key={id} label={label}>
              <StatusStepper
                aria-label={`Timesheet status: ${label}`}
                steps={timesheetSteps}
                currentStep={id}
              />
            </SpecimenRow>
          ))}
        </>
      }
      keyboard={[["Tab", "Skips it. The steps are not controls."]]}
      accessibility={[
        "It is an ordered list with a name, so a screen reader says how many steps there are.",
        "The current step has aria-current=step, and a step that is done says so after its name.",
        "Each state has its own mark, and the current name is heavier, so colour is never the only signal.",
      ]}
      doItems={[
        "Name a step with the status's own word.",
        "Keep it to three to five steps.",
      ]}
      dontItems={[
        "Do not use it to change the status: put a button next to it.",
        "Do not use it as navigation for a form in parts.",
      ]}
      stylesheets={[stylesheetOf("StatusStepper")]}
    />
  );
}
