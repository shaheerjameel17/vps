// The frame around every page inside an organization (PRD-008 §3, ENG-006 §22.3).
import { me } from "@vps/api-client";
import { useActiveMembership, useApi, useApiQuery } from "@vps/api-client/react";
import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import {
  AppShell,
  PageHeader,
  Settings,
  Sidebar,
  SidebarItem,
  type PageHeaderBreadcrumbItem,
} from "@vps/ui";
import { Suspense, useLayoutEffect, useState } from "react";
import { OtherOrganization } from "../ErrorView";
import { Loading } from "../Loading";
import { AccountMenu } from "./AccountMenu";
import { OrganizationSwitcher } from "./OrganizationSwitcher";

/** The Settings tabs that exist, and who sees each (PRD-008 §3). */
const settings = [
  { id: "/settings/organization", label: "Organization", needs: null },
  { id: "/settings/members", label: "Members & roles", needs: "tenancy.members.manage" },
] as const;

export function Shell() {
  const api = useApi();
  const { active } = useApiQuery(me, {});
  if (active?.organizationId !== api.organizationId()) return <OtherOrganization />;
  return <Frame />;
}

function Frame() {
  const router = useRouter();
  const { capabilities } = useActiveMembership();
  const { pathname, title, locationKey } = useRouterState({
    select: ({ location, matches }) => ({
      pathname: location.pathname,
      title: matches.at(-1)?.staticData.title ?? "Vulto",
      locationKey: location.href,
    }),
    structuralSharing: true,
  });
  // The overlay drawer belongs to the page it was opened on, so navigating closes it.
  const [drawerPage, setDrawerPage] = useState<string | null>(null);
  // The sheet scrolls, not the window, and it outlives the page: a new page starts at the top.
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0);
  }, [pathname]);

  const tabs = settings.filter(({ needs }) => !needs || capabilities.includes(needs));
  const inSettings = pathname.startsWith("/settings/");
  const breadcrumb: PageHeaderBreadcrumbItem[] = inSettings
    ? [{ label: "Settings", href: "/settings/organization" }, { label: title }]
    : [{ label: title }];

  return (
    <AppShell
      sidebar={
        <Sidebar
          aria-label="Primary"
          header={<OrganizationSwitcher />}
          footer={
            <>
              <ul className="vps-sidebar__list">
                <SidebarItem
                  label="Settings"
                  href="/settings/organization"
                  icon={Settings}
                  isCurrent={inSettings}
                />
              </ul>
              <AccountMenu />
            </>
          }
        >
          {null}
        </Sidebar>
      }
      header={
        <PageHeader
          breadcrumb={breadcrumb}
          {...(inSettings
            ? {
                tabs: tabs.map(({ id, label }) => ({ id, label })),
                tabsLabel: "Settings",
                selectedTabKey: pathname,
                onTabSelectionChange: (key: string) =>
                  void router.navigate({ href: key }),
              }
            : {})}
        />
      }
      isSidebarOpen={drawerPage === locationKey}
      onSidebarOpenChange={(isOpen) => setDrawerPage(isOpen ? locationKey : null)}
    >
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}
