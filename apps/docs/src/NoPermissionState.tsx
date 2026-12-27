// Components / No permission state (PLT-108; ENG-006 §7, §8, §19.7, §20.3, §20.4).
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import {
  Frame,
  NoPermissionList,
  NoPermissionPage as NoPermissionPageSpecimen,
  NoPermissionPanel,
  NoPermissionPeople,
  stack,
} from "./states-examples";

export function NoPermissionStatePage() {
  return (
    <UsagePage
      title="No permission state"
      summary="An icon, a title and a line that explain what a person cannot see and who can grant access, with an optional action such as Request access and an optional link."
      links="Linear ENG-006 §7, §8, §13.3, §19.7, §20.3, §20.4 · PRD-008 · PLT-108"
      purposeNote="Use it when a person navigates to a view, panel or collection they lack permission to see. Explain what is restricted and who can grant access. Never show a Retry button, because permission is not transient."
      purpose={
        <Frame>
          <NoPermissionPageSpecimen onAction={() => {}} />
        </Frame>
      }
      anatomy={[
        [
          "Icon",
          "Defaults to Lock from the Vulto Lucide set, size.icon.lg, muted and decorative.",
        ],
        [
          "Title",
          "What the person cannot see. type.display on a page, type.body-strong inline.",
        ],
        [
          "Description",
          "Who can grant access or why it is restricted, in secondary text.",
        ],
        [
          "Action",
          "Optional (such as Request access). Primary on a page, secondary inline.",
        ],
        ["Link", "Optional, a quieter second way on (such as a role permissions guide)."],
      ]}
      variantsNote="Two sizes: page, centred in a content area; inline, in a panel, a list or a table body."
      variants={
        <div style={stack}>
          <SpecimenRow label="Page (no action)">
            <Frame>
              <NoPermissionPageSpecimen includeLink={false} />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a list">
            <Frame>
              <NoPermissionList />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a table">
            <Frame>
              <NoPermissionPeople />
            </Frame>
          </SpecimenRow>
          <SpecimenRow label="Inline, in a panel">
            <NoPermissionPanel />
          </SpecimenRow>
        </div>
      }
      statesNote="No permission state has no hover, pending or retry state of its own; its action and link keep theirs."
      states={
        <Frame>
          <NoPermissionPageSpecimen onAction={() => {}} />
        </Frame>
      }
      keyboard={[
        ["Tab, Shift + Tab", "Move to the optional action and the optional link."],
        ["Enter, Space", "Activate the action."],
        ["Enter", "Follow the link."],
      ]}
      accessibility={[
        "The icon is decorative: the title and description say everything.",
        "A page title is a heading, level 2 unless headingLevel says otherwise. An inline title is text unless a level is given.",
        "Use headingLevel={1} when the state is all the page shows and nothing else on it is the page's heading. The title looks the same at every level.",
        "Static content with no live role on the block itself; announced once politely through the persistent status region when it appears.",
      ]}
      doItems={[
        "Name what the person cannot see and who can grant access.",
        "Offer Request access only when a request flow exists; otherwise omit the action.",
        "Keep it hidden rather than disabled where an entire navigation item or action is unavailable (ENG-006 §7).",
      ]}
      dontItems={[
        "Do not show a Retry button: permission errors are not transient.",
        "Do not use Error state for permission errors.",
        "Do not expose private record names, IDs or internal role keys.",
      ]}
      stylesheets={[stylesheetOf("StateBlock"), stylesheetOf("NoPermissionState")]}
    />
  );
}
