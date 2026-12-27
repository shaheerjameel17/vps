// Components / Metric tile (Linear ENG-006 §23.1; PLT-129). Fictional project numbers.
import { MetricTile, size, space } from "@vps/ui";
import type { ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";

/** Four tiles in a row; fewer where there is no room. */
export function TileRow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fit, minmax(min(${size.column.label}, 100%), 1fr))`,
        gap: space["16"],
        inlineSize: "100%",
      }}
    >
      {children}
    </div>
  );
}

export function ProjectTiles() {
  return (
    <TileRow>
      <MetricTile
        label="Hours used"
        value="212"
        unit="of 320 h"
        progress={{ value: 66, valueLabel: "212 of 320 h" }}
        detail={{
          label: "Approved and submitted time",
          rows: [
            { label: "Approved", value: "180 h" },
            { label: "Submitted", value: "32 h" },
          ],
        }}
      />
      <MetricTile
        label="Billable share of the hours logged in this phase"
        value="82"
        unit="%"
        progress={{ value: 82, tone: "success" }}
      />
      <MetricTile
        label="Budget"
        value="118"
        unit="% used"
        progress={{ value: 118, tone: "warning" }}
        detail={{ label: "Spent 47,200 of 40,000 dollars" }}
      />
      <MetricTile label="Next milestone" value="9" unit="working days" />
    </TileRow>
  );
}

export function MetricTilePage() {
  return (
    <UsagePage
      title="Metric tile"
      summary="One number with its label, a short unit and a quiet bar. What the number is made of is in a tooltip on the tile."
      links="Linear ENG-006 §23.1 · PRD-008 · PLT-129"
      purposeNote="Use a row of up to four tiles at the top of an overview. Tiles in one row are equally tall, and their bars line up."
      purpose={<ProjectTiles />}
      anatomy={[
        ["Label", "What the number is. It wraps rather than being cut."],
        ["Number and unit", "The number in the display size, the unit in body size."],
        ["Bar", "Optional: the progress bar, without its own text."],
        [
          "Detail",
          "Optional: an info button whose tooltip shows a line and rows. The pointer opens it from anywhere on the tile.",
        ],
      ]}
      variantsNote="The least: a label and a number. The most: a unit, a bar over 100% and a detail."
      variants={
        <TileRow>
          <MetricTile label="Open tasks" value="14" />
          <MetricTile
            label="Capacity this week"
            value="112"
            unit="%"
            progress={{ value: 112, tone: "danger", valueLabel: "45 of 40 h" }}
            detail={{ label: "45 h planned, 40 h of capacity" }}
          />
        </TileRow>
      }
      statesNote="Nothing used, all of it, and a detail with rows."
      states={
        <TileRow>
          <MetricTile label="Not started" value="0" unit="h" progress={{ value: 0 }} />
          <MetricTile
            label="All used"
            value="80"
            unit="h"
            progress={{ value: 100, valueLabel: "80 of 80 h", tone: "warning" }}
            detail={{
              label: "By role",
              rows: [
                { label: "Design", value: "30 h" },
                { label: "Engineering", value: "50 h" },
              ],
            }}
          />
        </TileRow>
      }
      keyboard={[
        ["Tab", "Moves to the info button of a tile that has a detail, and shows it."],
        ["Escape", "Closes the detail; focus stays."],
      ]}
      accessibility={[
        "A tile is a group named by its label, and the bar is a meter with a text value.",
        "The detail is the description of the info button, so it is read on focus, row by row.",
        "A bar over 100% has a line at the limit, so it is not colour alone.",
      ]}
      doItems={[
        "Explain a number that is worked out: give its parts in detail.",
        "Keep the unit short: h, %, days.",
      ]}
      dontItems={[
        "Do not put a control in a tile.",
        "Do not use more than one bar, or a colour without a meaning.",
      ]}
      stylesheets={[stylesheetOf("MetricTile"), stylesheetOf("ProgressBar")]}
    />
  );
}
