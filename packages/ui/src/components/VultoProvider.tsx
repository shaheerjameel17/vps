// What the app around the components knows and they should not be told one by one: the
// platform, the locale and the clock (Linear ENG-006 §19.7; PLT-85). The locale is React
// Aria's own (I18nProvider), so the arrow keys of a Board and the date on a card never
// disagree. Without a provider every value has a default, so nothing throws.
import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { I18nProvider, useLocale } from "react-aria-components";
import type { BusinessDate, Instant } from "../types";
import { PersistentAnnouncerHost } from "./Announcement";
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
  children: ReactNode;
}

type Environment = Pick<VultoProviderProps, "platform" | "today" | "now">;

const EnvironmentContext = createContext<Environment>({});

/**
 * Sets the platform, the locale and the clock for every Vulto component inside it. Put one
 * near the root of the app. A provider inside another keeps what it does not set.
 */
export function VultoProvider({
  platform,
  locale,
  today,
  now,
  children,
}: VultoProviderProps) {
  const outer = useContext(EnvironmentContext);
  const inherited = useLocale().locale;
  const environment = useMemo<Environment>(
    () => ({
      platform: platform ?? outer.platform,
      now: now ?? outer.now,
      // A new `now` brings its own day with it.
      today: today ?? (now === undefined ? outer.today : undefined),
    }),
    [outer, platform, today, now],
  );
  return (
    <I18nProvider locale={locale ?? inherited}>
      <EnvironmentContext value={environment}>
        <PersistentAnnouncerHost>{children}</PersistentAnnouncerHost>
      </EnvironmentContext>
    </I18nProvider>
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

/** Today on the user's calendar. A value that is not a day never hides the current one. */
export function useToday(): BusinessDate {
  const { today, now } = useContext(EnvironmentContext);
  if (today !== undefined && parseBusinessDate(today) !== null) return today;
  const moment = now === undefined ? null : readInstant(now);
  return currentDate(moment ?? new Date());
}
