// Object page layout (Linear ENG-006 §7, §13.4, §14.2, §15.2, §15.3, §16.6, §19.5, §19.7;
// ADR-013; PLT-53). A centred reading column (max 760 px, derived from size.overlay.dialog-lg
// + space.40) beside an inline-end complementary properties panel (size.panel.properties,
// 320 px). Hiding the panel via `isPanelOpen={false}` keeps the reading column centred. Below
// `objectPageStackWidth` (720 px) the panel stacks beneath the reading column. With
// `onTitleChange` the title is edited in place (§22.5, PLT-135).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Disclosure, DisclosurePanel } from "react-aria-components";
import { objectPageStackWidth } from "./breakpoints";
import type { HeadingLevel } from "../types";
import { EditableTitle } from "./internal/EditableTitle";
import { SectionToggle } from "./internal/SectionToggle";
import { SidePanelSurface } from "./SidePanel";

export { objectPageStackWidth };

export type ObjectPagePanelLayout = "auto" | "side" | "stacked";

export interface ObjectPageProps {
  /** The object's title, rendered as the page's level-1 heading (`<h1>`). */
  title: string;
  /**
   * Makes the title editable in place, and hears the new one. Press the title, or Enter on it,
   * to edit; Enter or leaving the field saves; Escape cancels. The new title is trimmed. An
   * empty one restores the old title and an unchanged one is not reported.
   */
  onTitleChange?: (title: string) => void;
  /** With `onTitleChange`: says what pressing the title does, and names the field. */
  editTitleLabel?: string;
  /** Optional metadata rendered above the title (object key, status label, badges). */
  titleMeta?: ReactNode;
  /** Long-form description rendered in `type/reading` (15/24), `space.8` below the title (§15.3). */
  description?: ReactNode;
  /** Reading-column sections (`ObjectPageSection`s), spaced `space.32` apart (§15.3). */
  children?: ReactNode;
  /** Properties panel content (typically a `PanelStack` of `PanelSection`s). */
  panel?: ReactNode;
  /** Accessible name of the complementary `<aside>` landmark. Defaults to `"Properties"`. */
  panelLabel?: string;
  /** Optional id for the `<aside>` landmark, for wiring `aria-controls` on a panel toggle. */
  panelId?: string;
  /**
   * Whether the properties panel is shown. Defaults to `true`. This is the way to hide the
   * panel for one view, such as a tab that needs the whole width: keep `panel` and pass
   * `isPanelOpen={false}`, and the panel leaves the tab order and the accessibility tree.
   */
  isPanelOpen?: boolean;
  /**
   * Controls whether the properties panel sits beside the reading column or stacks below it:
   * - `"auto"` (default): stacks below `objectPageStackWidth` (720 px).
   * - `"side"`: always sits beside the reading column.
   * - `"stacked"`: always stacks below the reading column.
   */
  panelLayout?: ObjectPagePanelLayout;
}

/** Detail page layout pairing a reading column with an optional collapsible side panel. */
export function ObjectPage({
  title,
  onTitleChange,
  editTitleLabel = "Edit title",
  titleMeta,
  description,
  children,
  panel,
  panelLabel = "Properties",
  panelId,
  isPanelOpen = true,
  panelLayout = "auto",
}: ObjectPageProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [measuredNarrow, setMeasuredNarrow] = useState(false);

  useEffect(() => {
    if (panelLayout !== "auto") return undefined;
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => {
      const width = node.getBoundingClientRect().width;
      if (width > 0) setMeasuredNarrow(width < objectPageStackWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [panelLayout]);

  const resolvedLayout =
    panelLayout === "stacked" || (panelLayout === "auto" && measuredNarrow)
      ? "stacked"
      : "side";

  const hasPanel = panel !== undefined && panel !== null;

  return (
    <div
      ref={rootRef}
      className="vps-object-page"
      data-panel-layout={resolvedLayout}
      data-panel-open={hasPanel && isPanelOpen ? "" : undefined}
    >
      <div className="vps-object-page__main">
        <article className="vps-object-page__reading">
          <header className="vps-object-page__header">
            {titleMeta ? <div className="vps-object-page__meta">{titleMeta}</div> : null}
            <h1 className="vps-object-page__title">
              {onTitleChange ? (
                <EditableTitle
                  title={title}
                  onTitleChange={onTitleChange}
                  editLabel={editTitleLabel}
                />
              ) : (
                title
              )}
            </h1>
            {description ? (
              <div className="vps-object-page__description">{description}</div>
            ) : null}
          </header>
          {children ? <div className="vps-object-page__sections">{children}</div> : null}
        </article>
      </div>

      {hasPanel ? (
        <SidePanelSurface
          id={panelId}
          className="vps-object-page__panel"
          innerClassName="vps-object-page__panel-inner"
          aria-label={panelLabel}
          isOpen={isPanelOpen}
        >
          {panel}
        </SidePanelSurface>
      ) : null}
    </div>
  );
}

export interface ObjectPageSectionProps {
  /** Section heading text, in sentence case. */
  title: string;
  /** Heading level (2 to 4 per ENG-006 §19.7). Defaults to `2`. */
  headingLevel?: HeadingLevel;
  /** Optional inline-end actions aligned with the section heading. */
  actions?: ReactNode;
  /** Optional id for anchor linking. */
  id?: string;
  /** Makes the heading a button that closes and opens the section. The actions stay. */
  isCollapsible?: boolean;
  /** Controlled, with `isCollapsible`: whether the content is shown. */
  isExpanded?: boolean;
  /** Uncontrolled, with `isCollapsible`: whether it starts open. It does, unless this is false. */
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Section content, placed `space.12` below the heading (§15.3). */
  children: ReactNode;
}

/** Titled content section inside an `ObjectPage`. */
export function ObjectPageSection({
  title,
  headingLevel = 2,
  actions,
  id,
  isCollapsible = false,
  isExpanded,
  defaultExpanded = true,
  onExpandedChange,
  children,
}: ObjectPageSectionProps) {
  const HeadingTag = `h${headingLevel}` as const;
  const header = (
    <div className="vps-object-page__section-header">
      {isCollapsible ? (
        <SectionToggle title={title} headingLevel={headingLevel} />
      ) : (
        <HeadingTag className="vps-object-page__section-title">{title}</HeadingTag>
      )}
      {actions ? <div className="vps-object-page__section-actions">{actions}</div> : null}
    </div>
  );

  if (isCollapsible) {
    return (
      <section id={id} className="vps-object-page__section">
        <Disclosure
          isExpanded={isExpanded}
          defaultExpanded={isExpanded === undefined ? defaultExpanded : undefined}
          onExpandedChange={onExpandedChange}
        >
          {header}
          <DisclosurePanel>
            <div className="vps-object-page__section-body">{children}</div>
          </DisclosurePanel>
        </Disclosure>
      </section>
    );
  }

  return (
    <section id={id} className="vps-object-page__section">
      {header}
      <div className="vps-object-page__section-body">{children}</div>
    </section>
  );
}
