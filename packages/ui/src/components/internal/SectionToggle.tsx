// The heading that opens and closes a section (Linear ENG-006 §16 item 6; PLT-33, PLT-144): a
// React Aria Disclosure trigger inside a heading, with the chevron after the title. It goes
// inside a Disclosure. PanelSection.css has its look.
import { Button as AriaButton, Heading } from "react-aria-components";
import { ChevronDown, ChevronRight, Icon } from "../../icons";
import type { HeadingLevel } from "../../types";

export function SectionToggle({
  title,
  headingLevel,
}: {
  title: string;
  headingLevel: HeadingLevel;
}) {
  return (
    <Heading level={headingLevel} className="vps-panel-section__heading">
      <AriaButton slot="trigger" className="vps-panel-section__toggle">
        <span className="vps-panel-section__title" title={title}>
          {title}
        </span>
        <span className="vps-panel-section__chevron" aria-hidden="true">
          <span className="vps-panel-section__chevron-down">
            <Icon icon={ChevronDown} size="sm" color="inherit" />
          </span>
          <span className="vps-panel-section__chevron-right">
            <Icon icon={ChevronRight} size="sm" color="inherit" />
          </span>
        </span>
      </AriaButton>
    </Heading>
  );
}
