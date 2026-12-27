// Capacity on a business date (DOM-006 §4). Only server/vps/people calls this for people.
import {
  eachDate,
  weekdayOf,
  type BusinessDate,
  type DailyMinutes,
  type Minutes,
} from "./dates";

/** Monday to Sunday. */
export type WeekMinutes = readonly Minutes[];

export type WorkingPattern = { effectiveFrom: BusinessDate; minutes: WeekMinutes };

/** `null` takes the whole day. */
export type Holiday = { date: BusinessDate; minutesOff: Minutes | null };

export type TimeOffSpan = {
  startDate: BusinessDate;
  endDate: BusinessDate;
  /** `null` takes the whole day. */
  minutesPerDay: Minutes | null;
  status: "pending" | "approved" | "cancelled";
};

export type WorkCalendar = {
  patterns: readonly WorkingPattern[];
  /** The person's own calendar and the closures of the organization together. */
  holidays: readonly Holiday[];
  timeOff: readonly TimeOffSpan[];
  /** The first and last day of the person, where known. */
  startDate: BusinessDate | null;
  endDate: BusinessDate | null;
};

export type CapacityDay = {
  date: BusinessDate;
  /** What the working pattern alone gives. 0 outside the person's own dates. */
  pattern: Minutes;
  holiday: Minutes;
  leave: Minutes;
  capacity: Minutes;
  /** A risk, never a reduction: what the day would lose if pending time off were approved. */
  pendingLeave: Minutes;
};

/** What a day of so many minutes loses. */
const off = (minutes: Minutes | null, pattern: Minutes) =>
  Math.min(pattern, minutes ?? pattern);
const leaveOf = (
  spans: readonly TimeOffSpan[],
  status: TimeOffSpan["status"],
  pattern: Minutes,
) =>
  spans.reduce(
    (total, span) =>
      span.status === status ? total + off(span.minutesPerDay, pattern) : total,
    0,
  );

export function capacityDays(
  calendar: WorkCalendar,
  startDate: BusinessDate,
  endDate: BusinessDate,
): CapacityDay[] {
  const { timeOff } = calendar;
  const patterns = calendar.patterns.toSorted((a, b) =>
    a.effectiveFrom < b.effectiveFrom ? 1 : -1,
  );
  const holidays = Map.groupBy(calendar.holidays, ({ date }) => date);
  const firstWeekday = weekdayOf(startDate);
  return eachDate(startDate, endDate).map((date, index) => {
    const isEmployed =
      (calendar.startDate === null || date >= calendar.startDate) &&
      (calendar.endDate === null || date <= calendar.endDate);
    const current = patterns.find(({ effectiveFrom }) => effectiveFrom <= date);
    const pattern = isEmployed ? (current?.minutes[(firstWeekday + index) % 7] ?? 0) : 0;
    const holiday = Math.max(
      0,
      ...(holidays.get(date) ?? []).map(({ minutesOff }) => off(minutesOff, pattern)),
    );
    const away = timeOff.filter(
      (entry) => entry.startDate <= date && entry.endDate >= date,
    );
    const leave = Math.min(pattern, leaveOf(away, "approved", pattern));
    const capacity = Math.max(0, pattern - holiday - leave);
    const pendingLeave = Math.min(capacity, leaveOf(away, "pending", pattern));
    return { date, pattern, holiday, leave, capacity, pendingLeave };
  });
}

export function capacitySeries(
  calendar: WorkCalendar,
  startDate: BusinessDate,
  endDate: BusinessDate,
): DailyMinutes {
  return Object.fromEntries(
    capacityDays(calendar, startDate, endDate).map(({ date, capacity }) => [
      date,
      capacity,
    ]),
  );
}

export type StandardDay = { minutes: WeekMinutes; closures: readonly Holiday[] };

/** The organization's standard day, against which needs are measured (DOM-007 §3). */
export function standardCalendar({ minutes, closures }: StandardDay): WorkCalendar {
  return {
    patterns: [{ effectiveFrom: "0001-01-01", minutes }],
    holidays: closures,
    timeOff: [],
    startDate: null,
    endDate: null,
  };
}
