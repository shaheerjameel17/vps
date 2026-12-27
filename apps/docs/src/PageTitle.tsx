// Patterns / Page title (PLT-176). The usage page, and the example the stories share.
import {
  Button,
  color,
  PageHeader,
  PageTitle,
  Plus,
  radius,
  space,
  type PageTitleProps,
} from "@vps/ui";
import type { ReactNode } from "react";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";
import { hairline } from "./foundation-page";

/** A page under its PageHeader. The body pads space.20, as the bar above it does. */
export function PageFrame({ children, dir }: { children: ReactNode; dir?: "rtl" }) {
  return (
    <div
      dir={dir}
      style={{
        background: color.bg.surface,
        border: hairline,
        borderRadius: radius.panel,
        overflow: "hidden",
      }}
    >
      <PageHeader breadcrumb={[{ id: "clients", label: "Clients" }]} />
      <div style={{ padding: space["20"] }}>{children}</div>
    </div>
  );
}

export const clientsTitle = {
  title: "Clients",
  description: "The companies you work for.",
  actions: (
    <Button variant="primary" iconStart={Plus}>
      New client
    </Button>
  ),
} satisfies PageTitleProps;

export function PageTitlePage() {
  return (
    <UsagePage
      title="Page title"
      summary="The top of a page's body: its heading, one line about it and its main action."
      links="Linear ENG-006 §14.4, §15.3 · PLT-176"
      purposeNote="Use one at the top of a list or settings page. The bar with the breadcrumb and the tabs is the PageHeader, and the top of one object's page is ObjectPage."
      purpose={
        <PageFrame>
          <PageTitle {...clientsTitle} />
        </PageFrame>
      }
      anatomy={[
        ["Title", "type.display. The page's level 1 heading."],
        ["Description", "Optional. One line in secondary text."],
        [
          "Actions",
          "Optional Buttons at the inline end, the primary one last. They go below the title where there is no room.",
        ],
      ]}
      variantsNote="With and without a description and actions. The component has no padding: the body it stands in gives it the space.20 of the PageHeader, so the title lines up with the breadcrumb."
      variants={
        <>
          <SpecimenRow label="Title only">
            <PageTitle title="Members" />
          </SpecimenRow>
          <SpecimenRow label="With a description">
            <PageTitle title="My work" description="Your open tasks." />
          </SpecimenRow>
        </>
      }
      statesNote="It has no states of its own; the actions keep theirs."
      states={<PageTitle {...clientsTitle} />}
      keyboard={[["Tab", "Moves to the actions. The title is not a tab stop."]]}
      accessibility={[
        "The title is always a level 1 heading, so a page has one PageTitle and no other level 1.",
        "The actions come after the title in reading order, also where they are drawn below it.",
      ]}
      doItems={[
        "Name the page as the navigation does.",
        "Keep the description to one line.",
      ]}
      dontItems={[
        "Do not use it inside a panel, a dialog or a section. Their headings start at level 2.",
        "Do not repeat the action in the PageHeader.",
      ]}
      stylesheets={[stylesheetOf("PageTitle")]}
    />
  );
}
