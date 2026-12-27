// Components / Status label (PLT-61).
import { space, StatusLabel, type StatusLabelTone } from "@vps/ui";
import { statusLabelTones } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import {
  SimpleTable,
  SpecimenRow,
  SurfaceMatrix,
  ThemePair,
  UsagePage,
} from "./component-page";

/** The words and fixed meanings of ENG-006 §3.2. */
export const statuses: Record<StatusLabelTone, { text: string; means: string }> = {
  neutral: { text: "Draft", means: "No judgement: draft, planned, internal." },
  info: { text: "In progress", means: "Informational, in progress." },
  success: { text: "Approved", means: "Done or approved." },
  attention: { text: "Client review", means: "Waiting on someone else." },
  warning: { text: "Blocked", means: "Needs your action, or a risk." },
  danger: { text: "Overallocated", means: "Conflict or failure." },
};

/** Every tone side by side, in both themes: no two dots look alike (PLT-151). */
export function StatusLabelTones() {
  return (
    <ThemePair>
      {() => (
        <span style={{ display: "flex", flexWrap: "wrap", gap: space["16"] }}>
          {statusLabelTones.map((tone) => (
            <StatusLabel key={tone} tone={tone}>
              {statuses[tone].text}
            </StatusLabel>
          ))}
        </span>
      )}
    </ThemePair>
  );
}

export function StatusLabelSurfaceMatrix() {
  return (
    <SurfaceMatrix
      label="Status label tones on each surface"
      rows={statusLabelTones}
      rowHeading="Tone"
      render={(row) => (
        <StatusLabel tone={row as StatusLabelTone}>
          {statuses[row as StatusLabelTone].text}
        </StatusLabel>
      )}
    />
  );
}

export function StatusLabelPage() {
  return (
    <UsagePage
      title="Status label"
      summary="A coloured dot and the status in words, with no fill. It shows a status in a row or a property, where a filled badge would be too loud."
      links="Linear ENG-006 §3.2, §6, §8, §13.3 · ADR-013 §3.4"
      purposeNote="Use a status label for every status except a task's own, which has the task status icon. Filled tints are for callouts, such as banners and inline alerts."
      purpose={
        <>
          <StatusLabel tone="info">In progress</StatusLabel>
          <StatusLabel tone="success">Approved</StatusLabel>
          <StatusLabel tone="warning">Blocked</StatusLabel>
        </>
      }
      anatomy={[
        ["Dot", "8 px, in the status icon colour. Decorative: the text says it."],
        ["Text", "The status in words, in text.primary. It is required."],
      ]}
      variantsNote="The six statuses of ENG-006 §3.2. Their meanings are fixed, so choose by meaning, not by colour."
      variants={
        <>
          <SpecimenRow label="all tones">
            {statusLabelTones.map((tone) => (
              <StatusLabel key={tone} tone={tone}>
                {statuses[tone].text}
              </StatusLabel>
            ))}
          </SpecimenRow>
          <SimpleTable
            label="Status meanings"
            columns={["Tone", "Means"]}
            rows={statusLabelTones.map((tone) => [tone, statuses[tone].means])}
          />
        </>
      }
      statesNote="A status label is static: it has no hover, press, focus or disabled state. What changes is the surface behind it, so each tone is shown on the five surfaces it sits on."
      states={<StatusLabelSurfaceMatrix />}
      keyboard={[["Tab", "Skips it. A status label takes no focus."]]}
      accessibility={[
        "Plain text in a span: the dot is hidden from assistive technology and the status words are read.",
        "Status is never shown by colour alone: the text is always present, and the component cannot be used without it.",
        "Each dot holds 3:1 and the text 4.5:1 against every surface it sits on, in both themes.",
      ]}
      doItems={[
        "Use the status's own words: Client review, not Yellow.",
        "Pick the tone by its fixed meaning.",
        "Keep a status the same tone everywhere.",
      ]}
      dontItems={[
        "Show the dot without the text.",
        "Give a status a fill in a row; fills are for callouts.",
        "Use warning for something that is merely late; overdue dates use the date chip.",
      ]}
      stylesheets={[stylesheetOf("StatusLabel")]}
    />
  );
}
