// Object page layout (Linear ENG-006 §7, §13.4, §14.2, §15.2, §15.3, §16.6, §19.5, §19.7;
// ADR-013; PLT-53). A centred reading column (max 760 px, derived from size.overlay.dialog-lg
// + space.40) beside an inline-end complementary properties panel (size.panel.properties,
// 320 px). Hiding the panel via `isPanelOpen={false}` keeps the reading column centred. Below
// `objectPageStackWidth` (720 px) the panel stacks beneath the reading column.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sizeOverlayDialogLg } from "../tokens/generated/numbers";
import type { HeadingLevel } from "../types";

/**
 * Container inline-size threshold (720 px = `size.overlay.dialog-lg` = 320 px panel + 400 px
 * minimum reading column) below which the properties panel stacks below the reading column.
 * ENG-006 is silent on the narrow-width behaviour; see the PLT-53 PR gaps list.
 */
export const objectPageStackWidth = sizeOverlayDialogLg;

export type ObjectPagePanelLayout = "auto" | "side" | "stacked";

export interface ObjectPageProps {
  /** The object's title, rendered as the page's level-1 heading (`<h1>`). */
  title: string;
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
  /** Whether the properties panel is shown. Defaults to `true`. */
  isPanelOpen?: boolean;
  /**
   * Controls whether the properties panel sits beside the reading column or stacks below it:
   * - `"auto"` (default): stacks below `objectPageStackWidth` (720 px).
   * - `"side"`: always sits beside the reading column.
   * - `"stacked"`: always stacks below the reading column.
   */
  panelLayout?: ObjectPagePanelLayout;
}

export function ObjectPage({
  title,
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
            <h1 className="vps-object-page__title">{title}</h1>
            {description ? (
              <div className="vps-object-page__description">{description}</div>
            ) : null}
          </header>
          {children ? <div className="vps-object-page__sections">{children}</div> : null}
        </article>
      </div>

      {hasPanel ? (
        <aside
          id={panelId}
          className="vps-object-page__panel"
          aria-label={panelLabel}
          data-open={isPanelOpen ? "" : undefined}
          inert={!isPanelOpen}
        >
          <div className="vps-object-page__panel-inner">{panel}</div>
        </aside>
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
  /** Section content, placed `space.12` below the heading (§15.3). */
  children: ReactNode;
}

export function ObjectPageSection({
  title,
  headingLevel = 2,
  actions,
  id,
  children,
}: ObjectPageSectionProps) {
  const HeadingTag = `h${headingLevel}` as const;

  return (
    <section id={id} className="vps-object-page__section">
      <div className="vps-object-page__section-header">
        <HeadingTag className="vps-object-page__section-title">{title}</HeadingTag>
        {actions ? (
          <div className="vps-object-page__section-actions">{actions}</div>
        ) : null}
      </div>
      <div className="vps-object-page__section-body">{children}</div>
    </section>
  );
}
