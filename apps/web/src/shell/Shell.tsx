// The frame around every page inside an organization (PRD-008 §3, ENG-006 §22.3).
import { me } from "@vps/api-client";
import {
  useActiveMembership,
  useApi,
  useApiQuery,
  useSeesColleagues,
} from "@vps/api-client/react";
import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import {
  AppShell,
  Building2,
  CalendarRange,
  FolderKanban,
  PageHeader,
  Settings,
  Sidebar,
  SidebarItem,
  SidebarSection,
  SquareCheck,
  Users,
  type PageHeaderBreadcrumbItem,
} from "@vps/ui";
import { Suspense, useLayoutEffect, useState } from "react";
import { OtherOrganization } from "../ErrorView";
import { Loading } from "../Loading";
import { AccountMenu } from "./AccountMenu";
import { BreadcrumbContext, type Crumbs } from "./breadcrumb";
import { OrganizationSwitcher } from "./OrganizationSwitcher";

type Viewer = Pick<ReturnType<typeof useActiveMembership>, "capabilities"> & {
  /** Whether they know more of a colleague than a name and an email (GOV-006 D-081). */
  seesColleagues: boolean;
};
type Tab = { id: string; label: string; isFor?: (viewer: Viewer) => boolean };

const seesColleagues = (viewer: Viewer) => viewer.seesColleagues;

/** The parts of the workspace that exist, in the order of PRD-008 §3, and who sees each. */
const areas = [
  {
    label: "Clients",
    href: "/clients",
    icon: Building2,
    addresses: /^\/(clients|c)(\/|$)/,
    isFor: ({ capabilities }: Viewer) => capabilities.includes("clients.manage"),
  },
  {
    label: "Projects",
    href: "/projects",
    icon: FolderKanban,
    addresses: /^\/(projects|p|t|k)(\/|$)/,
    isFor: () => true,
  },
  {
    label: "Planner",
    href: "/planner",
    icon: CalendarRange,
    addresses: /^\/planner$/,
    isFor: seesColleagues,
  },
  {
    label: "People",
    href: "/people",
    icon: Users,
    addresses: /^\/(people|m)(\/|$)/,
    isFor: () => true,
  },
];

/** The tabs of the pages that have them. */
function tabsOf(pathname: string): { label: string; tabs: Tab[] } | null {
  if (pathname.startsWith("/settings/")) {
    return {
      label: "Settings",
      tabs: [
        { id: "/settings/organization", label: "Organization" },
        {
          id: "/settings/members",
          label: "Members & roles",
          isFor: ({ capabilities }) => capabilities.includes("tenancy.members.manage"),
        },
      ],
    };
  }
  if (pathname === "/people" || pathname.startsWith("/people/")) {
    return {
      label: "People",
      tabs: [
        { id: "/people", label: "Directory" },
        { id: "/people/roles", label: "Roles", isFor: seesColleagues },
        { id: "/people/holidays", label: "Holidays", isFor: seesColleagues },
      ],
    };
  }
  const project = /^\/p\/[^/]+/.exec(pathname)?.[0];
  if (!project) return null;
  return {
    label: "Project",
    tabs: [
      { id: project, label: "Overview" },
      { id: `${project}/tasks`, label: "Tasks" },
      { id: `${project}/staffing`, label: "Staffing", isFor: seesColleagues },
    ],
  };
}

export function Shell() {
  const api = useApi();
  const { active } = useApiQuery(me, {});
  if (active?.organizationId !== api.organizationId()) return <OtherOrganization />;
  return <Frame />;
}

function Frame() {
  const router = useRouter();
  const { capabilities } = useActiveMembership();
  const viewer = { capabilities, seesColleagues: useSeesColleagues() };
  const [crumbs, setCrumbs] = useState<Crumbs | null>(null);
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

  const inSettings = pathname.startsWith("/settings/");
  const tabbed = tabsOf(pathname);
  const tabs = tabbed?.tabs.filter(({ isFor }) => isFor?.(viewer) ?? true) ?? [];
  const breadcrumb: PageHeaderBreadcrumbItem[] =
    crumbs?.pathname === pathname
      ? crumbs.items
      : inSettings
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
          <ul className="vps-sidebar__list">
            <SidebarItem
              label="My work"
              href="/my-work"
              icon={SquareCheck}
              isCurrent={pathname === "/my-work"}
            />
          </ul>
          <SidebarSection title="Workspace">
            {areas
              .filter(({ isFor }) => isFor(viewer))
              .map(({ label, href, icon, addresses }) => (
                <SidebarItem
                  key={href}
                  label={label}
                  href={href}
                  icon={icon}
                  isCurrent={addresses.test(pathname)}
                />
              ))}
          </SidebarSection>
        </Sidebar>
      }
      header={
        <PageHeader
          breadcrumb={breadcrumb}
          {...(tabbed && tabs.length > 1
            ? {
                tabs: tabs.map(({ id, label }) => ({ id, label })),
                tabsLabel: tabbed.label,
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
      <BreadcrumbContext value={setCrumbs}>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </BreadcrumbContext>
    </AppShell>
  );
}
