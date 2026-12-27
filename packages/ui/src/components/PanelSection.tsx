// Panel section and Panel stack (Linear ENG-006 §5, §6, §14.2, §16 item 6; ADR-013; PLT-33,
// PLT-76). A section is a rounded card with a header and a body, collapsed and expanded by a
// React Aria Disclosure. The header holds the title, which is the disclosure button inside a
// heading, and an optional "+" button beside it. The "+" is not inside the disclosure
// button: it is its own tab stop with its own name. A side panel is a stack of sections.
import type { ReactNode } from "react";
import { Disclosure, DisclosurePanel } from "react-aria-components";
import { Plus } from "../icons";
import type { HeadingLevel } from "../types";
import { IconButton } from "./Button";
import { SectionToggle } from "./internal/SectionToggle";

export interface PanelSectionAdd {
  /** What the "+" does: "Add label". Its accessible name and its tooltip. */
  label: string;
  /** Runs when the "+" is pressed. */
  onAction: () => void;
  isDisabled?: boolean;
}

export interface PanelSectionProps {
  /** The section's name, in sentence case: "Properties". It is the toggle's accessible name. */
  title: string;
  /** What the section holds. */
  children: ReactNode;
  /** Adds a "+" icon button after the title, with its own tab stop and name. */
  add?: PanelSectionAdd;
  /** Controlled: whether the body is shown. */
  isExpanded?: boolean;
  /** Uncontrolled: whether the section starts open. It does, unless this is false. */
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  /** The heading level of the title. A panel sits below the page's h1, so it is 2. */
  headingLevel?: HeadingLevel;
}

/** Titled section inside a side panel or `PanelStack` with an optional add action. */
export function PanelSection({
  title,
  children,
  add,
  isExpanded,
  defaultExpanded = true,
  onExpandedChange,
  headingLevel = 2,
}: PanelSectionProps) {
  return (
    <Disclosure
      className="vps-panel-section"
      isExpanded={isExpanded}
      defaultExpanded={isExpanded === undefined ? defaultExpanded : undefined}
      onExpandedChange={onExpandedChange}
    >
      <div className="vps-panel-section__header">
        <SectionToggle title={title} headingLevel={headingLevel} />
        {add ? (
          <IconButton
            icon={Plus}
            label={add.label}
            onPress={add.onAction}
            isDisabled={add.isDisabled}
            variant="ghost"
            size="sm"
          />
        ) : null}
      </div>
      <DisclosurePanel className="vps-panel-section__panel">
        <div className="vps-panel-section__body">{children}</div>
      </DisclosurePanel>
    </Disclosure>
  );
}

export interface PanelStackProps {
  /** `PanelSection`s, in order. */
  children: ReactNode;
}

/** Sections one above another, with one token gap between them (PLT-33). */
export function PanelStack({ children }: PanelStackProps) {
  return <div className="vps-panel-stack">{children}</div>;
}
