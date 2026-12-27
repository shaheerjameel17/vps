// Components / Progress bar (Linear ENG-006 §23.1; PLT-138). Fictional projects.
import {
  ProgressBar,
  PropertyList,
  PropertyRow,
  size,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@vps/ui";
import { statusLabelTones } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import { FieldFrame, SpecimenRow, UsagePage } from "./component-page";

const budgets = [
  { id: "nwh", name: "Northwind Portal", used: 212, budget: 320, tone: "neutral" },
  { id: "hbr", name: "Harbour audit", used: 74, budget: 80, tone: "warning" },
  { id: "brt", name: "Brightline Web", used: 250, budget: 200, tone: "danger" },
] as const;

/** An hours budget column: the bar and its text in a table cell. */
export function BudgetTable() {
  return (
    <Table aria-label="Projects">
      <TableHeader>
        <TableColumn isRowHeader defaultWidth={240}>
          Project
        </TableColumn>
        <TableColumn defaultWidth={240}>Hours budget</TableColumn>
      </TableHeader>
      <TableBody>
        {budgets.map(({ id, name, used, budget, tone }) => (
          <TableRow key={id} id={id} textValue={name}>
            <TableCell>{name}</TableCell>
            <TableCell>
              <ProgressBar
                aria-label={`Hours budget of ${name}`}
                value={(used / budget) * 100}
                valueLabel={`${used} of ${budget} h`}
                tone={tone}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function ProgressBarPage() {
  return (
    <UsagePage
      title="Progress bar"
      summary="How much of an amount is used, as a bar with a text value: hours of a budget, days of an allowance. It goes past 100 and marks what is over."
      links="Linear ENG-006 §8, §23.1 · PLT-138"
      purposeNote="Use it for a share of a known amount. The app works out the share, the words and the tone. To let a person set a share, use the percent slider."
      purpose={<BudgetTable />}
      anatomy={[
        ["Track", "The whole amount. Past 100% the track is the value instead."],
        ["Fill", "The used share, in the tone."],
        [
          "Limit mark",
          "Past 100% only: a line where 100% is. What is after it is danger.",
        ],
        ["Value", "The value in words. It is the per cent unless you give valueLabel."],
      ]}
      variantsNote="In a panel row, and without its text where the text is next to it already."
      variants={
        <FieldFrame>
          <div style={{ maxInlineSize: size.panel.properties }}>
            <PropertyList aria-label="Progress">
              <PropertyRow label="Hours">
                <ProgressBar
                  aria-label="Hours used"
                  value={66}
                  valueLabel="212 of 320 h"
                />
              </PropertyRow>
              <PropertyRow label="Deliverables">
                <ProgressBar
                  aria-label="Deliverables approved"
                  value={50}
                  valueLabel="3 of 6"
                  tone="success"
                />
              </PropertyRow>
            </PropertyList>
          </div>
          <ProgressBar aria-label="Hours used, bar only" value={66} isValueHidden />
        </FieldFrame>
      }
      statesNote="Each tone, then nothing used, all of it and more than all of it."
      states={
        <>
          {statusLabelTones.map((tone) => (
            <SpecimenRow key={tone} label={tone}>
              <FieldFrame>
                <ProgressBar aria-label={`Tone ${tone}`} value={60} tone={tone} />
              </FieldFrame>
            </SpecimenRow>
          ))}
          {[0, 100, 125, 300].map((value) => (
            <SpecimenRow key={value} label={`${value} per cent`}>
              <FieldFrame>
                <ProgressBar aria-label={`Value ${value}`} value={value} tone="warning" />
              </FieldFrame>
            </SpecimenRow>
          ))}
        </>
      }
      keyboard={[["Tab", "Skips it. It is read, not operated."]]}
      accessibility={[
        "It is a meter with a name and a text value, such as 250 of 200 h, 25% over.",
        "Over 100% is a taller line and words as well as a colour.",
        "The text is always read, also when isValueHidden leaves it out of the picture.",
      ]}
      doItems={[
        "Say in the name whose amount it is, so rows of a table differ.",
        "Give the amounts in valueLabel: 212 of 320 h says more than 66%.",
      ]}
      dontItems={[
        "Do not use it for loading: use a loading state.",
        "Do not cap the value at 100: being over is the point.",
      ]}
      stylesheets={[stylesheetOf("ProgressBar")]}
    />
  );
}
