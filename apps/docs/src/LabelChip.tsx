// Components / Label chip (PLT-61). Named Label chip because Label is the field label.
import { Avatar, FolderKanban, Icon, LabelChip, space, Users } from "@vps/ui";
import { labelChipColors } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, SurfaceMatrix, ThemePair, UsagePage } from "./component-page";

const names: Record<string, string> = {
  neutral: "Internal",
  "1": "Design",
  "2": "Delivery",
  "3": "Research",
  "4": "Marketing",
  "5": "Archive",
  "6": "Brand",
  "7": "Finance",
  "8": "Urgent",
  "9": "Growth",
  "10": "Other",
};

export function LabelChipSurfaceMatrix() {
  return (
    <SurfaceMatrix
      label="Label chip colours on each surface"
      rows={labelChipColors}
      rowHeading="Colour"
      render={(row) => (
        <LabelChip color={row as (typeof labelChipColors)[number]}>
          {names[row]}
        </LabelChip>
      )}
    />
  );
}

/** One chip of each kind: a dot, an icon and an avatar (§22.5). */
export function LabelChipKinds() {
  return (
    <>
      <LabelChip color="7">Finance</LabelChip>
      <LabelChip leading={<Icon icon={Users} size="sm" color="inherit" />}>
        Delivery team
      </LabelChip>
      <LabelChip leading={<Icon icon={FolderKanban} size="sm" color="inherit" />}>
        Harbour audit
      </LabelChip>
      <LabelChip leading={<Avatar name="Ayesha Khan" size="xs" decorative />}>
        Ayesha Khan
      </LabelChip>
    </>
  );
}

export function LabelChipKindsInBothThemes() {
  return (
    <ThemePair>
      {() => (
        <div style={{ display: "flex", flexWrap: "wrap", gap: space["8"] }}>
          <LabelChipKinds />
        </div>
      )}
    </ThemePair>
  );
}

export function LabelChipPage() {
  return (
    <UsagePage
      title="Label chip"
      summary="A coloured dot and a word in a quiet pill with a hairline. It tags a row, card or property with one label."
      links="Linear ENG-006 §3.3, §6, §13.3, §13.4, §14.1, §22.2, §22.5 · ADR-013 §3.4 · PLT-157"
      purposeNote="Use a label chip for a tag on an object, such as a project label. For a status, use a status label. For a due date, use a date chip."
      purpose={
        <>
          <LabelChip color="1">Design</LabelChip>
          <LabelChip color="7">Finance</LabelChip>
          <LabelChip>Internal</LabelChip>
        </>
      }
      anatomy={[
        [
          "Dot",
          "8 px, one of the ten categorical colours or neutral. Decorative: the text says it.",
        ],
        [
          "Leading",
          "Optional, in place of the dot: an Icon at size sm or an Avatar at size xs. Decorative too.",
        ],
        [
          "Text",
          "The label in sentence case, in text.secondary. It truncates with an ellipsis.",
        ],
        [
          "Pill",
          "bg.subtle with a border.subtle hairline (§22.2), the pill radius, a label line plus space.6 high.",
        ],
      ]}
      variantsNote="Neutral, the ten categorical colours, and an icon or an avatar in place of the dot. The colour is a key, never a colour value."
      variants={
        <>
          <SpecimenRow label="neutral">
            <LabelChip>Internal</LabelChip>
          </SpecimenRow>
          <SpecimenRow label="dot, icon, avatar">
            <LabelChipKinds />
          </SpecimenRow>
          <SpecimenRow label="categorical">
            {labelChipColors
              .filter((one) => one !== "neutral")
              .map((one) => (
                <LabelChip key={one} color={one}>
                  {names[one]}
                </LabelChip>
              ))}
          </SpecimenRow>
        </>
      }
      statesNote="A label chip is static: it has no hover, press, focus or disabled state. What changes is the surface behind it, so each colour is shown on the five surfaces it sits on."
      states={<LabelChipSurfaceMatrix />}
      keyboard={[["Tab", "Skips it. A label chip takes no focus."]]}
      accessibility={[
        "Plain text in a span: the dot is hidden from assistive technology and the text is read.",
        "The colour is never the only signal: the text is always there, and the dot is never shown alone (ENG-006 §3.3).",
        "Each dot holds 3:1 and the text 4.5:1 against every surface it sits on, in both themes.",
        "The dot colour is one of the categorical tokens chosen by key, so no colour is ever typed in.",
      ]}
      doItems={[
        "Use one or two words in sentence case.",
        "Keep a label the same colour wherever it appears.",
        "Show labels in the trailing meta of a row.",
      ]}
      dontItems={[
        "Show the dot without the text.",
        "Fill the pill with the colour; fills are for callouts.",
        "Use a label chip for status; use a status label.",
      ]}
      stylesheets={[stylesheetOf("LabelChip")]}
    />
  );
}
