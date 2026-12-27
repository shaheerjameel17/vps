// Components / Duration field (PLT-97, PLT-154). Purpose, anatomy, variants, parsing table, states,
// keyboard, accessibility, do and don't, tokens used (Linear ENG-006 §6, §8, §19.6, §19.7;
// DOM-006, DOM-008; ADR-013).
import { border, color, DurationField, radius, type } from "@vps/ui";
import type { CSSProperties } from "react";
import { stylesheetOf } from "./component-data";
import {
  FieldFrame,
  fieldStates,
  SpecimenRow,
  StateMatrix,
  UsagePage,
  type MatrixState,
} from "./component-page";
import { styles, textStyle } from "./foundation-page";

const rows = ["empty", "filled"] as const;

const parseExamples = [
  {
    input: "1:30",
    result: "90",
    formatted: "1 h 30 m",
    note: "Hours and two-digit minutes.",
  },
  {
    input: "1.5",
    result: "90",
    formatted: "1 h 30 m",
    note: "Bare numbers mean hours (rounded to integer minutes). A decimal comma, 1,5, reads the same.",
  },
  { input: "90m", result: "90", formatted: "1 h 30 m", note: "Explicit minutes." },
  {
    input: "1h 30m",
    result: "90",
    formatted: "1 h 30 m",
    note: "Hours and minutes with units.",
  },
  { input: "2h", result: "120", formatted: "2 h", note: "Explicit hours." },
  { input: "0:45", result: "45", formatted: "45 m", note: "Under one hour." },
  { input: "(empty)", result: "null", formatted: "—", note: "Cleared unless required." },
  {
    input: "1:5, 1h 30, abc",
    result: "null (invalid)",
    formatted: "Error",
    note: "Ambiguous or non-numeric input keeps text and shows error.",
  },
  {
    input: "-30m, -1:30",
    result: "null (invalid)",
    formatted: "Error",
    note: "Negative durations are rejected, unless allowsNegative is set.",
  },
  {
    input: "99999999h",
    result: "null (invalid)",
    formatted: "Error",
    note: "Values above the safe maximum are rejected.",
  },
] as const;

const local = {
  code: {
    fontFamily: "var(--docs-font-mono)",
    ...textStyle(type.mono),
    color: color.text.primary,
  },
  cell: {
    ...styles.cell,
    height: "auto",
    verticalAlign: "top",
  },
  tableWrap: {
    border: `${border.width.default} solid ${color.border.subtle}`,
    borderRadius: radius.card,
    overflowX: "auto",
  },
} satisfies Record<string, CSSProperties>;

function cell(row: string, state: MatrixState) {
  return (
    <FieldFrame>
      <DurationField
        label="Estimate"
        description="Accepted: 1:30, 1.5 (hours), 90m."
        errorMessage="Enter a duration like 1:30, 1.5, or 90m."
        defaultValue={row === "filled" ? 90 : null}
        isInvalid={state === "invalid"}
        isReadOnly={state === "read-only"}
        isDisabled={state === "disabled"}
      />
    </FieldFrame>
  );
}

export function DurationFieldStateMatrix() {
  return (
    <StateMatrix
      label="Duration field states"
      rows={rows}
      rowHeading="Value"
      states={fieldStates}
      target="input"
      render={cell}
    />
  );
}

export function DurationFieldPage() {
  return (
    <UsagePage
      title="Duration field"
      summary="A text input for estimates and logged time. Accepts 1:30, 1.5 (hours), and 90m, stores integer minutes, and formats with the shared duration formatter on blur."
      links="Linear ENG-006 §6, §8, §19.6, §19.7 · DOM-006 · DOM-008 · ADR-013 · PLT-97 · PLT-154"
      purposeNote="Use Duration field whenever a user enters effort, an estimate, or logged time. Values are stored as integer minutes (DOM-006, DOM-008) and bare decimals such as 1.5 mean 1.5 hours."
      purpose={
        <FieldFrame>
          <DurationField
            label="Estimate"
            description="Type 1:30, 1.5 (hours), or 90m."
            defaultValue={90}
          />
        </FieldFrame>
      }
      anatomy={[
        ["Label", "Above the field, label type. A star after it marks a required field."],
        [
          "Field",
          "Rounded rectangle at size.control.md with tabular figures so digits align.",
        ],
        ["Hint", "Optional helper text below the field in secondary text colour."],
        [
          "Error",
          "Appears when input cannot be parsed or violates min/max/required, with an icon.",
        ],
      ]}
      variantsNote="Supports empty, prefilled, required, and min/max bounds (in integer minutes). Bare decimals such as 1.5 are interpreted as hours."
      variants={
        <>
          <SpecimenRow label="empty">
            <FieldFrame>
              <DurationField label="Estimate" />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="prefilled (90 min)">
            <FieldFrame>
              <DurationField label="Estimate" defaultValue={90} />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="bounded (15 m – 8 h)">
            <FieldFrame>
              <DurationField
                label="Daily log"
                description="Between 15 m and 8 h."
                min={15}
                max={480}
                defaultValue={120}
              />
            </FieldFrame>
          </SpecimenRow>
          <SpecimenRow label="allowsNegative">
            <FieldFrame>
              <DurationField
                label="Change to the budget"
                description="8h adds hours, -8h takes them away."
                allowsNegative
                defaultValue={-480}
              />
            </FieldFrame>
          </SpecimenRow>
          <div style={local.tableWrap}>
            <table aria-label="Duration parsing rules" style={styles.table}>
              <thead>
                <tr>
                  <th scope="col" style={styles.headCell}>
                    Input
                  </th>
                  <th scope="col" style={styles.headCell}>
                    Minutes
                  </th>
                  <th scope="col" style={styles.headCell}>
                    Formatted on blur
                  </th>
                  <th scope="col" style={styles.headCell}>
                    Rule
                  </th>
                </tr>
              </thead>
              <tbody>
                {parseExamples.map((row) => (
                  <tr key={row.input}>
                    <th scope="row" style={local.cell}>
                      <code style={local.code}>{row.input}</code>
                    </th>
                    <td style={local.cell}>
                      <code style={local.code}>{row.result}</code>
                    </td>
                    <td style={local.cell}>{row.formatted}</td>
                    <td style={local.cell}>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      statesNote="Empty and filled fields across all six states. Invalid input keeps the typed text so the user can correct it."
      states={<DurationFieldStateMatrix />}
      keyboard={[
        ["Tab", "Moves focus into and out of the input."],
        [
          "Blur (Tab out)",
          "Parses the input, commits integer minutes, and formats the display.",
        ],
        [
          "Enter",
          "Commits the typed value first, then submits the form with it. The form may be controlled or not.",
        ],
      ]}
      accessibility={[
        "Built on React Aria TextField, wiring label, description, aria-invalid, and error message.",
        "Errors are announced via FieldError with an icon and text, never colour alone.",
        "Input text is preserved on parse error so users can edit rather than retype.",
      ]}
      doItems={[
        "Store and pass integer minutes through value, defaultValue, and onChange.",
        "Explain accepted formats (1:30, 1.5, 90m) in the description when helpful.",
      ]}
      dontItems={[
        "Do not store decimal hours in domain state (DOM-006).",
        "Do not omit a visible label.",
        "Do not set allowsNegative for an estimate or logged time. It is for a change to an amount.",
      ]}
      stylesheets={[
        stylesheetOf("Field"),
        stylesheetOf("TextField"),
        stylesheetOf("DurationField"),
      ]}
    />
  );
}
