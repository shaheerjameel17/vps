// Components / Breadcrumb (PLT-94). Extracted from PageHeader and PeekPanel.
import { Breadcrumb, type BreadcrumbItem } from "@vps/ui";
import { stylesheetOf } from "./component-data";
import { SpecimenRow, UsagePage } from "./component-page";

export const sampleBreadcrumbItems: readonly BreadcrumbItem[] = [
  { id: "clients", label: "Clients", href: "#/clients" },
  { id: "harbour", label: "Harbour Bank", href: "#/clients/harbour" },
  { id: "audit", label: "Q4 Platform Audit" },
];

export const longBreadcrumbItems: readonly BreadcrumbItem[] = [
  {
    id: "clients",
    label: "Clients and Engagements",
    href: "#/clients",
  },
  {
    id: "harbour",
    label: "Harbour International Advisory Group",
    href: "#/clients/harbour",
  },
  { id: "audit", label: "Q4 Platform Audit" },
];

export function BreadcrumbPage() {
  return (
    <UsagePage
      title="Breadcrumb"
      summary="Ancestor trail used in PageHeader and PeekPanel, with the current item last."
      links="ENG-006 §13.4, §14.4, §19.5; ADR-013 (React Aria Breadcrumbs)"
      purposeNote="Shows up to three hierarchy levels. Ancestor items navigate via href or onAction; the last item is the current page."
      purpose={<Breadcrumb items={sampleBreadcrumbItems} label="Example breadcrumb" />}
      anatomy={[
        [
          "Nav landmark",
          "A <nav> labelled 'Breadcrumb' by default so screen readers can jump to the trail.",
        ],
        [
          "Ancestor link",
          "Muted text (text.muted) with 24 px min block target that underlines on hover and shows a focus ring.",
        ],
        [
          "Separator",
          "14 px ChevronRight in icon.muted, hidden from assistive technology and mirrored in RTL.",
        ],
        [
          "Current item",
          "Strong text (type.body-strong / text.primary) with aria-current='page' and priority over ancestors when space is tight.",
        ],
      ]}
      variantsNote="Single-item page title, multi-level trail, and narrow truncation where ancestors ellipses first."
      variants={
        <>
          <SpecimenRow label="single item">
            <Breadcrumb
              items={[{ id: "inbox", label: "Inbox" }]}
              label="Single-item breadcrumb"
            />
          </SpecimenRow>
          <SpecimenRow label="truncated">
            <div style={{ maxInlineSize: "var(--size-overlay-dialog-sm)" }}>
              <Breadcrumb items={longBreadcrumbItems} label="Truncated breadcrumb" />
            </div>
          </SpecimenRow>
        </>
      }
      statesNote="Ancestor links support hover (underline) and keyboard focus-visible ring; the current item is non-interactive."
      states={<Breadcrumb items={sampleBreadcrumbItems} label="States breadcrumb" />}
      keyboard={[
        [
          "Tab",
          "Moves focus between ancestor links; the current page item is not a link.",
        ],
        ["Enter", "Activates the focused ancestor link (href or onAction)."],
      ]}
      accessibility={[
        "Wrapped in a <nav> with an accessible label ('Breadcrumb' by default).",
        "The final item carries aria-current='page' and no href or onAction handler.",
        "Text meets 4.5:1 contrast in both Light and Dark themes.",
      ]}
      doItems={[
        "Keep trails to three levels or fewer.",
        "Provide href or onAction on ancestor items.",
      ]}
      dontItems={[
        "Use Breadcrumb for flat tabs or steppers; use Tabs for sibling views.",
        "Truncate the current page title before shrinking ancestor labels.",
      ]}
      stylesheets={[stylesheetOf("Breadcrumb")]}
    />
  );
}
