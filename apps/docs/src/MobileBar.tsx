// Components / Mobile bar (Linear ENG-006 §7, §23.1; PLT-101).
import {
  Clock,
  Ellipsis,
  Inbox,
  ListTodo,
  MobileBar,
  type MobileBarItem,
  type MobileBarProps,
} from "@vps/ui";
import type { ReactNode } from "react";
import { RealisticAppShell, ShellFrame } from "./AppShell";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

/** The first set of places (ENG-006 §23.1). */
export const mobileBarItems: readonly MobileBarItem[] = [
  { id: "inbox", label: "Inbox", icon: Inbox, href: "#/inbox", count: 3 },
  {
    id: "my-work",
    label: "My Work",
    icon: ListTodo,
    href: "#/my-work",
    isCurrent: true,
  },
  { id: "time", label: "Time", icon: Clock, href: "#/time" },
  { id: "more", label: "More", icon: Ellipsis, opensSidebar: true },
];

export function DocsMobileBar({
  items = mobileBarItems,
  "aria-label": label = "Main",
}: Partial<MobileBarProps>) {
  return <MobileBar aria-label={label} items={items} />;
}

const phoneWidth = 390;

/** As wide as a phone. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ inlineSize: phoneWidth, maxInlineSize: "100%" }}>
      <ShellFrame>{children}</ShellFrame>
    </div>
  );
}

const barWidth = { inlineSize: phoneWidth, maxInlineSize: "100%" };

export function MobileBarPage() {
  return (
    <UsagePage
      outerLandmark={false}
      title="Mobile bar"
      summary="The main places at the bottom of a phone. AppShell shows it when the app is 640 px wide or less, where the sidebar is a drawer."
      links="Linear ENG-006 §7, §8, §23.1 · PLT-101"
      purposeNote="Pass it to AppShell as mobileBar. More opens the sidebar."
      purpose={
        <PhoneFrame>
          <RealisticAppShell mobileBar={<DocsMobileBar />} />
        </PhoneFrame>
      }
      anatomy={[
        ["Item", "An icon over one or two short words. The whole item is the target."],
        ["Count", "A number on the icon, such as unread items. Over 99 it is '99+'."],
        ["Current", "A neutral fill and strong text, as in the sidebar."],
        ["More", "The last item. With opensSidebar it opens the sidebar's drawer."],
      ]}
      variantsNote="Three to five items share the width."
      variants={
        <>
          <SpecimenRow label="three">
            <div style={barWidth}>
              <DocsMobileBar
                aria-label="Three places"
                items={mobileBarItems.slice(0, 3)}
              />
            </div>
          </SpecimenRow>
          <SpecimenRow label="five">
            <div style={barWidth}>
              <DocsMobileBar
                aria-label="Five places"
                items={[
                  ...mobileBarItems.slice(0, 3),
                  {
                    id: "projects",
                    label: "Client projects",
                    icon: ListTodo,
                    href: "#/projects",
                    count: 120,
                  },
                  ...mobileBarItems.slice(3),
                ]}
              />
            </div>
          </SpecimenRow>
        </>
      }
      statesNote="A label that is too long is cut. Keep it to one or two short words."
      states={
        <SpecimenRow label="no counts">
          <div style={barWidth}>
            <DocsMobileBar
              aria-label="Without counts"
              items={mobileBarItems.map((item) => ({ ...item, count: 0 }))}
            />
          </div>
        </SpecimenRow>
      }
      keyboard={[
        ["Tab", "Goes through the items, after the page's content."],
        ["Enter", "Opens the place."],
        ["Escape", "Closes the drawer that More opened, and goes back to More."],
      ]}
      accessibility={[
        "It is a navigation landmark, and the current item has aria-current='page'.",
        "Every item is at least 44 px high and wide.",
        "The count is part of the item's name: 'Inbox 3'.",
        "It has its own room under the content, so nothing scrolls behind it. Toasts and a docked peek stay above it.",
        "It leaves room for the phone's own bar at the bottom of the screen.",
      ]}
      doItems={[
        "Use the first set: Inbox, My Work, Time and More.",
        "Keep every place of the bar in the sidebar too.",
      ]}
      dontItems={[
        "Do not put an action in it, such as New task.",
        "Do not show it on a wide screen: the sidebar is there.",
      ]}
      stylesheets={[stylesheetOf("MobileBar")]}
    />
  );
}
