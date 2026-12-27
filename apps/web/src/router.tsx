import type { Api } from "@vps/api-client/react";
import { ApiError } from "@vps/api-client";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  type ParsedLocation,
} from "@tanstack/react-router";
import { ErrorView } from "./ErrorView";
import { Loading } from "./Loading";
import { safeAddress, signInAddress } from "./navigation";
import { NotFound } from "./NotFound";
import { Root } from "./Root";

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
  interface StaticDataRouteOption {
    /** The page's name, for the browser tab and the breadcrumb. */
    title?: string;
  }
}

/**
 * The object letters of ADR-011 §2 that have no page yet. They stay free for their object:
 * no other route may use them, and until then they are Not Found like any unknown address.
 */
export const reservedLetters = ["d", "v", "o", "s"] as const;

const rootRoute = createRootRouteWithContext<{ api: Api }>()({ component: Root });

/** The signed-in person, or the sign-in page and back. */
async function requirePerson(api: Api, location: ParsedLocation) {
  try {
    return await api.start();
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
      throw redirect({
        href: signInAddress({ pathname: location.pathname, search: location.searchStr }),
      });
    }
    throw error;
  }
}

// ------------------------------------------------------------------ Before an organization

const entryRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "entry",
  component: lazyRouteComponent(() => import("./entry/EntryLayout"), "EntryLayout"),
});

const signInRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/sign-in",
  staticData: { title: "Sign in" },
  validateSearch: (search): { next?: string } =>
    search.next === undefined
      ? {}
      : { next: safeAddress(search.next, window.location.origin) },
  component: lazyRouteComponent(() => import("./entry/SignInPage"), "SignInPage"),
});
const signUpRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/sign-up",
  staticData: { title: "Create your account" },
  component: lazyRouteComponent(() => import("./entry/SignUpPage"), "SignUpPage"),
});
const verifyEmailRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/verify-email",
  staticData: { title: "Confirm your email address" },
  component: lazyRouteComponent(
    () => import("./entry/VerifyEmailPage"),
    "VerifyEmailPage",
  ),
});
const forgotPasswordRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/forgot-password",
  staticData: { title: "Reset your password" },
  component: lazyRouteComponent(
    () => import("./entry/PasswordPages"),
    "ForgotPasswordPage",
  ),
});
const resetPasswordRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/reset-password",
  staticData: { title: "Choose a new password" },
  component: lazyRouteComponent(
    () => import("./entry/PasswordPages"),
    "ResetPasswordPage",
  ),
});
const invitationRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/invitation",
  staticData: { title: "Join an organization" },
  component: lazyRouteComponent(() => import("./entry/InvitationPage"), "InvitationPage"),
});
const organizationsRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/organizations",
  staticData: { title: "Your organizations" },
  validateSearch: (search): { ended?: boolean } =>
    search.ended === true ? { ended: true } : {},
  beforeLoad: ({ context, location }) => requirePerson(context.api, location),
  component: lazyRouteComponent(
    () => import("./entry/OrganizationsPage"),
    "OrganizationsPage",
  ),
});
const newOrganizationRoute = createRoute({
  getParentRoute: () => entryRoute,
  path: "/organizations/new",
  staticData: { title: "Create an organization" },
  beforeLoad: ({ context, location }) => requirePerson(context.api, location),
  component: lazyRouteComponent(
    () => import("./entry/NewOrganizationPage"),
    "NewOrganizationPage",
  ),
});

// ------------------------------------------------------------------ Inside an organization

const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  beforeLoad: async ({ context, location }) => {
    const me = await requirePerson(context.api, location);
    if (!me.active) throw redirect({ to: "/organizations" });
    return { active: me.active };
  },
  component: lazyRouteComponent(() => import("./shell/Shell"), "Shell"),
});

const indexRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/my-work", replace: true });
  },
});
const myWorkRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/my-work",
  staticData: { title: "My work" },
  component: lazyRouteComponent(() => import("@vps/feature-delivery"), "MyTasksPage"),
});
const clientsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/clients",
  staticData: { title: "Clients" },
  component: lazyRouteComponent(() => import("./shell/work"), "Clients"),
});
const clientRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/c/$publicId",
  staticData: { title: "Client" },
  component: lazyRouteComponent(() => import("./shell/work"), "Client"),
});
const projectsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/projects",
  staticData: { title: "Projects" },
  component: lazyRouteComponent(() => import("./shell/work"), "Projects"),
});
const projectRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/p/$publicId",
  staticData: { title: "Project" },
  component: lazyRouteComponent(() => import("./shell/work"), "Project"),
});
const projectTasksRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/p/$publicId/tasks",
  staticData: { title: "Tasks" },
  component: lazyRouteComponent(() => import("./shell/work"), "Tasks"),
});
const projectStaffingRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/p/$publicId/staffing",
  staticData: { title: "Staffing" },
  component: lazyRouteComponent(() => import("./shell/staffing"), "Staffing"),
});
const taskRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/t/$publicId",
  staticData: { title: "Task" },
  component: lazyRouteComponent(() => import("./shell/work"), "Task"),
});
const keyRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/k/$key",
  staticData: { title: "Task" },
  component: lazyRouteComponent(() => import("./shell/work"), "TaskByKey"),
});
const plannerRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/planner",
  staticData: { title: "Planner" },
  component: lazyRouteComponent(
    () => import("@vps/feature-people-capacity/planner"),
    "PlannerPage",
  ),
});
const peopleRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people",
  staticData: { title: "People" },
  component: lazyRouteComponent(
    () => import("@vps/feature-people-capacity"),
    "DirectoryPage",
  ),
});
const rolesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people/roles",
  staticData: { title: "Roles" },
  component: lazyRouteComponent(
    () => import("@vps/feature-people-capacity"),
    "RolesPage",
  ),
});
const holidaysRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people/holidays",
  staticData: { title: "Holidays" },
  component: lazyRouteComponent(
    () => import("@vps/feature-people-capacity"),
    "HolidaysPage",
  ),
});
const personRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/m/$publicId",
  staticData: { title: "Person" },
  component: lazyRouteComponent(() => import("./shell/people"), "Person"),
});
const organizationRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings/organization",
  staticData: { title: "Organization" },
  component: lazyRouteComponent(() => import("@vps/feature-admin"), "OrganizationPage"),
});
const membersRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings/members",
  staticData: { title: "Members & roles" },
  component: lazyRouteComponent(() => import("@vps/feature-admin"), "MembersPage"),
});
const accountRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/account",
  staticData: { title: "Your account" },
  component: lazyRouteComponent(() => import("./account/AccountPage"), "AccountPage"),
});
const unknownRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "$",
  staticData: { title: "Page not found" },
  component: NotFound,
});

export const routeTree = rootRoute.addChildren([
  entryRoute.addChildren([
    signInRoute,
    signUpRoute,
    verifyEmailRoute,
    forgotPasswordRoute,
    resetPasswordRoute,
    invitationRoute,
    organizationsRoute,
    newOrganizationRoute,
  ]),
  shellRoute.addChildren([
    indexRoute,
    myWorkRoute,
    clientsRoute,
    clientRoute,
    projectsRoute,
    projectRoute,
    projectTasksRoute,
    projectStaffingRoute,
    taskRoute,
    keyRoute,
    plannerRoute,
    peopleRoute,
    rolesRoute,
    holidaysRoute,
    personRoute,
    organizationRoute,
    membersRoute,
    accountRoute,
    unknownRoute,
  ]),
]);

export function createAppRouter(api: Api) {
  return createRouter({
    routeTree,
    context: { api },
    // One boundary per route (ARC-002 §9): a page that fails leaves the shell standing.
    defaultErrorComponent: ErrorView,
    defaultNotFoundComponent: NotFound,
    defaultPendingComponent: Loading,
  });
}
