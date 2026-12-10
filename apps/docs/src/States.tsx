// Components / Empty, loading and error states (PLT-83). Which to use when, and the three of
// them in a list, a table and a panel.
import { LoadingState } from "@vps/ui";
import { ComponentPage, Section, SimpleTable, SpecimenRow } from "./component-page";
import {
  EmptyList,
  EmptyPanel,
  EmptyPeople,
  ErrorPanel,
  ErrorPeople,
  Frame,
  LoadingPanel,
  RetryingList,
  stack,
} from "./states-examples";

export function StatesPage() {
  return (
    <ComponentPage
      title="Empty, loading and error states"
      summary="What a view shows when it has nothing, when its content is on the way, and when it could not be fetched."
      links="Linear ENG-006 §6, §7, §8 · ADR-013 · PLT-83"
    >
      <Section id="which" title="Which to use when">
        <SimpleTable
          label="Which to use when"
          columns={["The view", "Use", "Not"]}
          rows={[
            [
              "Has loaded and has nothing",
              "Empty state, with the action that fills it",
              "An error, or a blank area",
            ],
            [
              "Is fetching a list or a table",
              "Loading state skeleton rows (a Table that keeps its header uses isLoading)",
              "A spinner",
            ],
            [
              "Is fetching something too small for rows",
              "Loading state spinner",
              "A skeleton of one row",
            ],
            [
              "Could not fetch, and has nothing to show",
              "Error state with Retry, in place of the content",
              "A toast, which goes away",
            ],
            [
              "Could not refresh, and still has the last data",
              "Keep the data, and an Inline alert or Banner above it",
              "Error state, which would hide the data",
            ],
            [
              "A save or another action failed",
              "Inline alert or Toast next to the action",
              "Error state: the content is still there",
            ],
            [
              "Filters or a search match nothing",
              "Empty state that says so, with an action that clears them",
              "The first-use empty state",
            ],
          ]}
        />
      </Section>
      <Section id="list" title="In a list">
        <div style={stack}>
          <SpecimenRow label="Empty">
            <Frame>
              <EmptyList />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Loading">
            <Frame>
              <LoadingState thing="tasks" shape="list" rows={3} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Error">
            <Frame>
              <RetryingList />
            </Frame>
          </SpecimenRow>
        </div>
      </Section>
      <Section
        id="table"
        title="In a table"
        note="An empty table keeps its header, with the empty state as its body. A first load and a failed one stand in place of the table."
      >
        <div style={stack}>
          <SpecimenRow label="Empty">
            <Frame>
              <EmptyPeople />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Loading">
            <Frame>
              <LoadingState thing="people" shape="table" rows={3} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Error">
            <Frame>
              <ErrorPeople />
            </Frame>
          </SpecimenRow>
        </div>
      </Section>
      <Section id="panel" title="In a panel">
        <div style={stack}>
          <SpecimenRow label="Empty">
            <EmptyPanel />
          </SpecimenRow>
          <SpecimenRow label="Loading">
            <LoadingPanel />
          </SpecimenRow>
          <SpecimenRow label="Error">
            <ErrorPanel />
          </SpecimenRow>
        </div>
      </Section>
    </ComponentPage>
  );
}
