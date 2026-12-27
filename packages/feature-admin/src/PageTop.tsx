import type { ReactNode } from "react";

/** A settings page's title, one line about it, and its main action. */
export function PageTop({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-top">
      <div>
        <h1 className="admin-title">{title}</h1>
        {description ? <p className="admin-text">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}
