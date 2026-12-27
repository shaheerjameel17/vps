import { Outlet, useRouterState } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loading } from "../Loading";

/** The frame around signing in: one narrow column, and the page's title as its heading. */
export function EntryLayout() {
  const title = useRouterState({
    select: ({ matches }) => matches.at(-1)?.staticData.title,
  });
  return (
    <main className="entry">
      <div className="entry__column">
        <p className="entry__product">Vulto</p>
        <h1 className="page-title">{title}</h1>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </div>
    </main>
  );
}
