// Components / Loading state (PLT-83). The usage page.
import { LoadingState } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { Frame, LoadingPanel, stack } from "./states-examples";

export function LoadingStatePage() {
  return (
    <UsagePage
      title="Loading state"
      summary="Skeleton rows where a list or a table is on its way, and a spinner where an area is too small for rows."
      links="Linear ENG-006 §5, §6, §7, §8 · PLT-83"
      purposeNote="Use it while content is fetched for the first time. Keep content that is already on screen while it refreshes."
      purpose={
        <Frame>
          <LoadingState thing="tasks" />
        </Frame>
      }
      anatomy={[
        ["Area", "aria-busy while it is on screen."],
        ["Skeleton rows", "As high as a list or table row in either density."],
        ["Spinner", "For a small area, such as a panel."],
        ["Announcement", "Loading, then what: said once, politely, and not shown."],
      ]}
      variantsNote="Three shapes: list, table and spinner."
      variants={
        <div style={stack}>
          <SpecimenRow label="List">
            <Frame>
              <LoadingState thing="tasks" shape="list" rows={3} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Table">
            <Frame>
              <LoadingState thing="people" shape="table" rows={3} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Spinner, in a panel">
            <LoadingPanel />
          </SpecimenRow>
        </div>
      }
      statesNote="There is one state. Under reduced motion the rows are still, and the spinner stops turning and pulses."
      states={
        <Frame>
          <LoadingState thing="projects" rows={2} />
        </Frame>
      }
      keyboard={[["Tab", "Nothing here takes focus."]]}
      accessibility={[
        "The skeletons and the spinner are hidden from assistive technology.",
        "One polite status says Loading and what is loading.",
        "Name the thing, not the component: tasks, people, comments.",
      ]}
      doItems={[
        "Match the shape to what is coming.",
        "Use one for an area, not one for each part of it.",
        "Use Table's isLoading when the header is already known.",
      ]}
      dontItems={[
        "Do not use a spinner for a list or a table.",
        "Do not replace content you already have with a skeleton.",
      ]}
      stylesheets={[
        stylesheetOf("LoadingState"),
        stylesheetOf("Skeleton"),
        stylesheetOf("Spinner"),
      ]}
    />
  );
}
