// What a timeline draws (Linear ENG-006 §23.1; PLT-128, PLT-139): each row's bars and markers
// with their place on the date scale, the line they are on, and the words that say the same.
import type { DayMark, Key } from "../../types";
import { readDay } from "../businessDate";
import { markedSpans, weeksWide, type DateScale, type TimelineScale } from "../dateScale";
import { formatDayNumber } from "../dayMarks";
import type { TooltipRow } from "../Tooltip";
import type { TimelineBar, TimelineLabels, TimelineMarker, TimelineRow } from "./types";

/** Where an item's label is: on its bar, or beside a bar that is too narrow for it. */
export type LabelPlace = "inside" | "after" | "before";

export interface DrawnItem {
  key: Key;
  bar?: TimelineBar;
  marker?: TimelineMarker;
  label: string;
  from: number;
  length: number;
  lane: number;
  place: LabelPlace;
  /** The bar goes on before, or after, the dates shown. */
  startsBefore: boolean;
  endsAfter: boolean;
  /** The whole item in words. */
  text: string;
  details: TooltipRow[];
}

export interface DrawnRow {
  row: TimelineRow;
  items: DrawnItem[];
  lanes: number;
  closed: { from: number; length: number; text: string }[];
  text: string;
}

/** A label beside its bar has this much room, and a bar narrower than the second has one. */
const besideWidth = 2;
const narrowWidth = 1.5;

/** "7 Dec to 18 Dec", or one day. */
export function formatDays(first: number, last: number, locale: string): string {
  const format = (day: number) =>
    formatDayNumber(day, locale, { day: "numeric", month: "short" });
  return first === last ? format(first) : `${format(first)} to ${format(last)}`;
}

interface Context {
  dates: DateScale;
  scale: TimelineScale;
  locale: string;
  labels: TimelineLabels;
}

type Placed = Omit<DrawnItem, "lane" | "place">;

function drawBar(bar: TimelineBar, { dates, locale, labels }: Context): Placed[] {
  const start = readDay(bar.startDate);
  const end = readDay(bar.endDate);
  if (start === null || end === null || end < start) return [];
  if (end < dates.first || start > dates.last) return [];
  const from = dates.at(Math.max(start, dates.first));
  const kind = bar.kind ?? "committed";
  const words = [
    ...(kind === "committed" ? [] : [labels[kind]]),
    ...(kind === "over" && bar.isAcknowledged ? [labels.acknowledged] : []),
  ];
  const details = [
    { label: labels.dates, value: formatDays(start, end, locale) },
    ...(words.length > 0 ? [{ label: labels.status, value: words.join(", ") }] : []),
    ...(bar.details ?? []),
  ];
  return [
    {
      key: bar.id,
      bar,
      label: bar.label,
      from,
      length: dates.at(Math.min(end, dates.last) + 1) - from,
      startsBefore: start < dates.first,
      endsAfter: end > dates.last,
      text: itemText(bar.label, details),
      details,
    },
  ];
}

function drawMarker(
  marker: TimelineMarker,
  { dates, locale, labels }: Context,
): Placed[] {
  const day = readDay(marker.date);
  if (!dates.has(day)) return [];
  const details = [
    { label: labels[marker.kind], value: formatDays(day, day, locale) },
    ...(marker.details ?? []),
  ];
  return [
    {
      key: marker.id,
      marker,
      label: marker.label,
      // At the end of its day, so a due date follows the bar that ends on it.
      from: dates.at(day + 1),
      length: 0,
      startsBefore: false,
      endsAfter: false,
      text: itemText(marker.label, details),
      details,
    },
  ];
}

const itemText = (label: string, details: readonly TooltipRow[]) =>
  [label, ...details.map((detail) => `${detail.label} ${detail.value}`)].join(", ");

/** Puts each item on the first line where it and its label are clear of the others. */
function stack(items: Placed[], { dates, scale }: Context): DrawnItem[] {
  const beside = weeksWide(besideWidth, scale);
  const narrow = weeksWide(narrowWidth, scale);
  const lanes: number[] = [];
  return items
    .map((item) => {
      const end = item.from + item.length;
      const place: LabelPlace =
        item.length >= narrow
          ? "inside"
          : end + beside > dates.length && item.from >= beside
            ? "before"
            : "after";
      return {
        item,
        place,
        left: place === "before" ? item.from - beside : item.from,
        right: place === "after" ? end + beside : end,
      };
    })
    .sort((one, other) => one.left - other.left)
    .map(({ item, place, left, right }) => {
      const free = lanes.findIndex((until) => until <= left);
      const lane = free === -1 ? lanes.length : free;
      lanes[lane] = right;
      return { ...item, place, lane };
    })
    .sort((one, other) => one.from - other.from || one.lane - other.lane);
}

/** The marked days, with their place and their words. */
export function drawClosed(marks: readonly DayMark[] | undefined, context: Context) {
  const { dates, locale } = context;
  return markedSpans(marks, dates).map(({ first, last, label }) => {
    const from = dates.at(first);
    return {
      from,
      length: dates.at(last + 1) - from,
      text: `${formatDays(first, last, locale)}: ${label}`,
    };
  });
}

export function drawRow(row: TimelineRow, context: Context): DrawnRow {
  const items = stack(
    [
      ...(row.bars ?? []).flatMap((bar) => drawBar(bar, context)),
      ...(row.markers ?? []).flatMap((marker) => drawMarker(marker, context)),
    ],
    context,
  );
  const closed = drawClosed(row.closedDays, context);
  return {
    row,
    items,
    lanes: Math.max(1, ...items.map(({ lane }) => lane + 1)),
    closed,
    text: [
      ...(row.description ? [row.description] : []),
      ...items.map(({ text }) => text),
      ...closed.map(({ text }) => text),
    ].join(". "),
  };
}
