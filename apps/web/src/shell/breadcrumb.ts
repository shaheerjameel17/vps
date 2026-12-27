import { useRouterState } from "@tanstack/react-router";
import type { PageHeaderBreadcrumbItem } from "@vps/ui";
import { createContext, useContext, useLayoutEffect } from "react";

/** What the page of an object says in the breadcrumb, once the object is there. */
export type Crumbs = { pathname: string; items: PageHeaderBreadcrumbItem[] };
export const BreadcrumbContext = createContext<(crumbs: Crumbs) => void>(() => undefined);

export function useBreadcrumb(...items: PageHeaderBreadcrumbItem[]): void {
  const show = useContext(BreadcrumbContext);
  const pathname = useRouterState({ select: ({ location }) => location.pathname });
  const text = JSON.stringify(items);
  useLayoutEffect(() => {
    show({ pathname, items: JSON.parse(text) as PageHeaderBreadcrumbItem[] });
  }, [show, pathname, text]);
}
