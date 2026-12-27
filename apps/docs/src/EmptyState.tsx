// Components / Empty state (PLT-83). The usage page.
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import {
  EmptyList,
  EmptyPage,
  EmptyPanel,
  EmptyPeople,
  Frame,
  stack,
} from "./states-examples";

export function EmptyStatePage() {
  return (
    <UsagePage
      title="Empty state"
      summary="An icon, a title and one line that say a view has nothing in it yet, with at most one action and one link."
      links="Linear ENG-006 §4, §5, §6, §7, §13.3 · PLT-83"
      purposeNote="Use it when a view has loaded and there is nothing to show. Say what will be here, and offer the one thing that puts something there."
      purpose={<EmptyPage />}
      anatomy={[
        ["Icon", "From the Vulto Lucide set, size.icon.lg, muted and decorative."],
        ["Title", "type.display on a page, type.body-strong inline."],
        ["Line", "One sentence in secondary text."],
        ["Action", "Optional. Primary on a page, secondary inline."],
        ["Link", "Optional, a quieter second way on."],
      ]}
      variantsNote="Two sizes: page, centred in a content area; inline, in a panel, a list or a table body."
      variants={
        <div style={stack}>
          <SpecimenRow label="Inline, in a list">
            <Frame>
              <EmptyList />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a table">
            <Frame>
              <EmptyPeople />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a panel">
            <EmptyPanel />
          </SpecimenRow>
        </div>
      }
      statesNote="The empty state has no hover or focus of its own; its action and link keep theirs."
      states={
        <Frame>
          <EmptyPage />
        </Frame>
      }
      keyboard={[
        ["Tab, Shift + Tab", "Move to the action and the link."],
        ["Enter, Space", "Press the action."],
        ["Enter", "Follow the link."],
      ]}
      accessibility={[
        "The icon is decorative: the title and the line say everything.",
        "A page title is a heading, level 2 unless headingLevel says otherwise. An inline title is text unless a level is given.",
        "Use headingLevel={1} when the state is all the page shows and nothing else on it is the page's heading. The title looks the same at every level.",
        "It has no live role: it is read in its place.",
      ]}
      doItems={[
        "Say what will be here.",
        "Offer the action that fills the view.",
        "When filters match nothing, say that, and offer to clear them.",
      ]}
      dontItems={[
        "Do not use it while the content is still loading.",
        "Do not use it for a failure: that is Error state.",
        "Do not put two buttons in it.",
      ]}
      stylesheets={[stylesheetOf("StateBlock"), stylesheetOf("EmptyState")]}
    />
  );
}
