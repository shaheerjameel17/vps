// Status stepper (Linear ENG-006 §8, §23.1; PLT-142): the named steps of a status, in order,
// with the current one marked. It is read, not operated, so it needs no React Aria.
import { VisuallyHidden } from "react-aria-components";
import { Circle, CircleCheck, CircleDot, Icon } from "../icons";
import type { Key } from "../types";

export interface StatusStep {
  id: Key;
  /** The step's name, in sentence case: "Submitted". */
  label: string;
  /** A short fact about the step, under its name: "12 Dec". */
  description?: string;
}

export interface StatusStepperProps {
  /** Names the list for assistive technology: "Timesheet status". Required. */
  "aria-label": string;
  /** The steps, in order. */
  steps: readonly StatusStep[];
  /** The `id` of the step the object is in. The steps before it are done. */
  currentStep: Key;
  /** Said after the name of a step that is done. */
  doneLabel?: string;
}

const icons = { done: CircleCheck, current: CircleDot, upcoming: Circle } as const;

/** Read-only row of named steps, such as Open, Submitted, Approved, with the current one marked. */
export function StatusStepper({
  "aria-label": ariaLabel,
  steps,
  currentStep,
  doneLabel = "done",
}: StatusStepperProps) {
  const currentIndex = steps.findIndex(({ id }) => id === currentStep);
  return (
    <ol className="vps-stepper" aria-label={ariaLabel}>
      {steps.map(({ id, label, description }, index) => {
        const state =
          index < currentIndex ? "done" : index === currentIndex ? "current" : "upcoming";
        return (
          <li
            key={id}
            className="vps-stepper__step"
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="vps-stepper__mark" aria-hidden="true">
              <Icon icon={icons[state]} size="md" color="inherit" />
            </span>
            <span className="vps-stepper__text">
              <span className="vps-stepper__label">{label}</span>
              {state === "done" ? (
                <VisuallyHidden elementType="span">, {doneLabel}</VisuallyHidden>
              ) : null}
              {description ? (
                <span className="vps-stepper__description">{description}</span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
