// Date chip (Linear ENG-006 §6, §16 item 5; PLT-32, PLT-61): a due date as an outlined pill
// with a glyph that follows the tone. The tone is worked out from the date and today's date: default,
// soon or overdue. It is static, and becomes a React Aria button only when it is given
// `onPress` (ADR-013). Created and updated dates are plain muted text, not this chip.
import type { ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import type { LucideIcon } from "lucide-react";
import { AlarmClock, Calendar, CircleAlert, Icon } from "../icons";
import type { BusinessDate } from "../types";
import { noDateText, parseBusinessDate, readDay } from "./businessDate";
import "./DateChip.css";

export const dateChipTones = ["default", "soon", "overdue"] as const;
export type DateChipTone = (typeof dateChipTones)[number];

/**
 * How many days ahead still count as soon. A date from today up to this many days after it
 * is soon; a date before today is overdue. ENG-006 gives no number; this is set here once.
 */
export const dateChipSoonDays = 3;

/** Today on the user's calendar, as a business date. */
export function currentDate(now: Date = new Date()): BusinessDate {
  const pad = (value: number) => String(value).padStart(2, "0");
  const year = String(now.getFullYear()).padStart(4, "0");
  return `${year}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` as BusinessDate;
}

/** `today` if it is a day, else the current date: a bad `today` never hides a good date. */
function dayOrCurrent(today: BusinessDate): BusinessDate {
  return readDay(today) === null ? currentDate() : today;
}

/**
 * Overdue before today; soon from today through `dateChipSoonDays` later; else default. A
 * date that is not a day has no tone, so it is default.
 */
export function dateChipTone(
  date: BusinessDate,
  today: BusinessDate = currentDate(),
): DateChipTone {
  const day = readDay(date);
  const from = readDay(dayOrCurrent(today));
  if (day === null || from === null) return "default";
  const daysAway = day - from;
  if (daysAway < 0) return "overdue";
  return daysAway <= dateChipSoonDays ? "soon" : "default";
}

/**
 * "12 Dec", or "12 Dec 2027" when the year is not this year. Uses Intl, no library. A date
 * that is not a day reads "No date".
 */
export function formatChipDate(
  date: BusinessDate,
  today: BusinessDate = currentDate(),
  locale = "en-GB",
): string {
  const day = readDay(date);
  if (day === null) return noDateText;
  const sameYear = date.slice(0, 4) === dayOrCurrent(today).slice(0, 4);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    // The date is a calendar day, so format it as one, whatever the viewer's zone.
    timeZone: "UTC",
  }).format(new Date(day * 86_400_000));
}

/** What the tone adds to the name, so it is never carried by colour alone (§8). */
const toneWords: Record<DateChipTone, string> = {
  default: "",
  soon: ", soon",
  overdue: ", overdue",
};

/** The glyph follows the tone, so the tone is not colour alone (§8): all from the registry. */
export const toneGlyphs: Record<DateChipTone, LucideIcon> = {
  default: Calendar,
  soon: AlarmClock,
  overdue: CircleAlert,
};

/** The accessible name: "Due 12 Dec, overdue". One string, so no spacing depends on layout. */
export function dateChipName(text: string, tone: DateChipTone): string {
  return `Due ${text}${toneWords[tone]}`;
}

export interface DateChipProps {
  isDisabled?: boolean;
  id?: string;
  autoFocus?: boolean;
  "aria-describedby"?: string;
  /** The due date as `YYYY-MM-DD`. */
  date: BusinessDate;
  /** Today as `YYYY-MM-DD`. Defaults to the current date; tests and docs pass it. */
  today?: BusinessDate;
  /** The language of the month name. */
  locale?: string;
  /** Makes the chip a button, for example to open a date picker. Without it, it is static. */
  onPress?: () => void;
}

function Content({
  date,
  tone,
  text,
}: {
  date: BusinessDate;
  tone: DateChipTone;
  text: string;
}): ReactNode {
  // The drawn chip is hidden from assistive technology and replaced by one hidden string,
  // so the name is exactly "Due 12 Dec, overdue" in every browser and screen reader.
  return (
    <>
      <span className="vps-date-chip__visible" aria-hidden="true">
        <span className="vps-date-chip__icon">
          <Icon icon={toneGlyphs[tone]} size="sm" color="inherit" />
        </span>
        <time dateTime={date}>{text}</time>
      </span>
      <span className="vps-date-chip__hidden">{dateChipName(text, tone)}</span>
    </>
  );
}

/** The chip for a value that is not a date: quiet, with no tone, and "No date" for a name. */
function NoDate(): ReactNode {
  return (
    <span className="vps-date-chip__visible">
      <span className="vps-date-chip__icon">
        <Icon icon={Calendar} size="sm" color="inherit" />
      </span>
      {noDateText}
    </span>
  );
}

export function DateChip({
  date,
  today = currentDate(),
  locale,
  onPress,
  ...behaviour
}: DateChipProps) {
  const isInvalid = parseBusinessDate(date) === null;
  const tone = isInvalid ? undefined : dateChipTone(date, today);
  // `formatChipDate` also reports a date that is not one.
  const text = formatChipDate(date, today, locale);
  const content = tone ? <Content date={date} tone={tone} text={text} /> : <NoDate />;
  const state = { "data-tone": tone, "data-invalid": isInvalid ? "" : undefined };
  if (!onPress) {
    // A static chip takes no focus and no press, so it ignores the button behaviour.
    return (
      <span className="vps-date-chip" data-shape="pill" {...state}>
        {content}
      </span>
    );
  }
  return (
    <AriaButton
      {...behaviour}
      onPress={() => onPress()}
      className="vps-date-chip"
      data-shape="pill"
      data-interactive=""
      {...state}
    >
      {content}
    </AriaButton>
  );
}
