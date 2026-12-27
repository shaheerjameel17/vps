// Page title (Linear ENG-006 §14.4, §15.3; PLT-176). The top of a page's body: its heading,
// one line about it and its main action. The bar above it, with the breadcrumb and the tabs,
// is the PageHeader. It has no padding of its own, so it lines up with the page below it.
import type { ReactNode } from "react";

export interface PageTitleProps {
  /** The page's level 1 heading. */
  title: string;
  /** One line about the page, under the title. */
  description?: string;
  /** Buttons at the inline end, which go below the title where there is no room. */
  actions?: ReactNode;
}

/** The heading of a page, with an optional description and actions. */
export function PageTitle({ title, description, actions }: PageTitleProps) {
  return (
    <div className="vps-page-title">
      <div className="vps-page-title__text">
        <h1 className="vps-page-title__heading">{title}</h1>
        {description ? (
          <p className="vps-page-title__description">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="vps-page-title__actions">{actions}</div> : null}
    </div>
  );
}
