// What the app around the components knows and they should not be told one by one: the
// platform, the locale and the clock (Linear ENG-006 §19.7; PLT-85). The locale is React
// Aria's own (I18nProvider), so the arrow keys of a Board and the date on a card never
// disagree. Without a provider every value has a default, so nothing throws. The app's router
// comes in here too (PLT-145), so links take an `href` and the package knows no router.
import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { I18nProvider, RouterProvider, useLocale } from "react-aria-components";
import type { BusinessDate, Instant, RouterOptions } from "../types";
import { PersistentAnnouncerHost } from "./Announcement";
import type { DateHoliday } from "./datePickerShared";
import { currentDate, parseBusinessDate } from "./businessDate";
import { readInstant } from "./relativeTime";
import { detectPlatform, type Platform } from "./shortcut";

export interface VultoProviderProps {
  /** Which keys shortcuts show and listen for. The reader's own platform unless set. */
  platform?: Platform;
  /** A BCP 47 tag, such as "en-GB". The browser's locale unless set. */
  locale?: string;
  /** Today on the user's calendar. The day of `now` unless set. */
  today?: BusinessDate;
  /** The moment relative times are measured from. The current time unless set. */
  now?: Instant;
  /** The holidays every calendar marks, unless a picker has `holidays` of its own. */
  holidays?: readonly (BusinessDate | DateHoliday)[];
  /**
   * The app router's own way to go to a page. With it, every link inside changes the page
   * without loading a document. A new tab, a download and another site stay the browser's.
   * Without it, links are plain links. Set it for the life of the app: adding or removing it
   * later mounts the content again.
   */
  navigate?: (href: string, options?: RouterOptions) => void;
  /**
   * A hook that turns a link's `href` into the address the browser shows, for a router with a
   * base path. It is used with `navigate`, and only for paths of the app.
   */
  useHref?: (href: string) => string;
  children: ReactNode;
}

/** Has a scheme or a host of its own, such as "https:", "mailto:" or "//cdn". */
const leavesTheApp = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** A router reads every address as a path of the app, so other ones are kept from it. */
function forAppPaths(useRouterHref: (href: string) => string) {
  return function useAppHref(href: string): string {
    const resolved = useRouterHref(href);
    return href === "" || leavesTheApp.test(href) ? href : resolved;
  };
}

type Environment = Pick<VultoProviderProps, "platform" | "today" | "now" | "holidays">;

const EnvironmentContext = createContext<Environment>({});

/**
 * Sets the platform, the locale, the clock and the router for every Vulto component inside it. Put one
 * near the root of the app. A provider inside another keeps what it does not set.
 */
export function VultoProvider({
  platform,
  locale,
  today,
  now,
  holidays,
  navigate,
  useHref,
  children,
}: VultoProviderProps) {
  const outer = useContext(EnvironmentContext);
  const inherited = useLocale().locale;
  const environment = useMemo<Environment>(
    () => ({
      platform: platform ?? outer.platform,
      now: now ?? outer.now,
      holidays: holidays ?? outer.holidays,
      // A new `now` brings its own day with it.
      today: today ?? (now === undefined ? outer.today : undefined),
    }),
    [outer, platform, today, now, holidays],
  );
  const useAppHref = useMemo(() => useHref && forAppPaths(useHref), [useHref]);
  const content = (
    <I18nProvider locale={locale ?? inherited}>
      <EnvironmentContext value={environment}>
        <PersistentAnnouncerHost>{children}</PersistentAnnouncerHost>
      </EnvironmentContext>
    </I18nProvider>
  );
  if (!navigate) return content;
  return (
    <RouterProvider navigate={navigate} useHref={useAppHref}>
      {content}
    </RouterProvider>
  );
}

const subscribeNever = () => () => {};
const serverPlatform = (): Platform => "other";

/**
 * The provider's platform, else this browser's; "other" on the server and until the page
 * has loaded.
 */
export function usePlatform(): Platform {
  const detected = useSyncExternalStore(subscribeNever, detectPlatform, serverPlatform);
  return useContext(EnvironmentContext).platform ?? detected;
}

/** The locale that dates and times are written in. */
export function useVultoLocale(): string {
  return useLocale().locale;
}

/** The provider's `now`, or nothing: the caller then reads the current time. */
export function useNow(): Instant | undefined {
  return useContext(EnvironmentContext).now;
}

/** The provider's holidays, or nothing. */
export function useHolidays() {
  return useContext(EnvironmentContext).holidays;
}

/** Today on the user's calendar. A value that is not a day never hides the current one. */
export function useToday(): BusinessDate {
  const { today, now } = useContext(EnvironmentContext);
  if (today !== undefined && parseBusinessDate(today) !== null) return today;
  const moment = now === undefined ? null : readInstant(now);
  return currentDate(moment ?? new Date());
}
