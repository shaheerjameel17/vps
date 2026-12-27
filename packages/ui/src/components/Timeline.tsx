// Timeline (Linear ENG-006 §3.3, §5, §8, §23.1; DOM-007; PLT-128, PLT-139): groups of rows,
// each with dated bars and markers, on a scale of weeks, months or quarters. It never edits a
// date, and it calculates nothing about capacity: the app passes the bars it wants to show.
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  Tooltip as AriaTooltip,
  TooltipTriggerStateContext,
  useLocale,
  VisuallyHidden,
} from "react-aria-components";
import { AlarmClock, CalendarRange, Check, Icon, TriangleAlert } from "../icons";
import type { Key } from "../types";
import { readDay } from "./businessDate";
import { dateScale, scaleHeader, weekShare, type ScalePart } from "./dateScale";
import { formatDayNumber } from "./dayMarks";
import { EmptyState } from "./EmptyState";
import { LoadingState } from "./LoadingState";
import { useCoverableOpenState } from "./modalLayer";
import { handleRowKeys } from "./rowKeys";
import { useFocusedRowKey } from "./selection";
import { fitLabels } from "./timeline/fitLabels";
import {
  drawClosed,
  drawRow,
  type DrawnItem,
  type DrawnRow,
} from "./timeline/timelineModel";
import {
  defaultTimelineLabels,
  type TimelineLabels,
  type TimelineProps,
} from "./timeline/types";
import { TooltipContent, tooltipOpenDelay } from "./Tooltip";
import { useToday, useVultoLocale } from "./VultoProvider";

export type { TimelineScale } from "./dateScale";
export {
  defaultTimelineLabels,
  type TimelineBar,
  type TimelineBarKind,
  type TimelineGroup,
  type TimelineLabels,
  type TimelineMarker,
  type TimelineProps,
  type TimelineRow,
} from "./timeline/types";

const rowSelector = ".vps-timeline__row--data";
const itemSelector = ".vps-timeline__item";
const labelSelector = ".vps-timeline__label";
const tabStop = 0;
const notATabStop = -1;
/** How many rows Page Up and Page Down pass. */
const pageStep = 10;
/** Today starts this far into the dates on screen, so what comes next has most of the room. */
const todayShare = 0.25;

/**
 * One card serves every bar, so there is no React Aria trigger for each of hundreds. While it
 * is drawn it is open, and the timeline decides when that is.
 */
const cardState = {
  isOpen: true,
  shouldSkipAnimation: true,
  open: () => {},
  close: () => {},
};

/** Numbers for the stylesheet, which turns them into widths and heights. */
const vars = (values: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(values).map(([name, value]) => [`--${name}`, value]),
  ) as CSSProperties;

const closestIn = (target: EventTarget | null, selector: string) =>
  target instanceof Element ? target.closest<HTMLElement>(selector) : null;

/** Rows of dated bars and markers, on a scale of weeks, months or quarters. Read-only. */
export function Timeline({
  onFocusedKeyChange,
  isPending = false,
  loadingLabel = "timeline",
  loadingRowCount,
  renderEmptyState,
  labels,
  ...props
}: TimelineProps) {
  const root = useRef<HTMLDivElement>(null);
  const { startDate, endDate, rows, groups } = props;
  const dates = useMemo(() => dateScale(startDate, endDate), [startDate, endDate]);
  const copy = useMemo(() => ({ ...defaultTimelineLabels, ...labels }), [labels]);
  useFocusedRowKey(root, rowSelector, onFocusedKeyChange);
  const hasRows = Boolean(rows?.length || groups?.some((group) => group.rows.length > 0));

  return (
    <div ref={root} className="vps-timeline">
      {isPending ? (
        <LoadingState shape="table" label={loadingLabel} rows={loadingRowCount} />
      ) : dates && hasRows ? (
        <TimelineGrid {...props} dates={dates} copy={copy} />
      ) : renderEmptyState ? (
        renderEmptyState()
      ) : (
        <EmptyState
          icon={CalendarRange}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
        />
      )}
    </div>
  );
}

/** The card of the item that is hovered or focused. */
interface Card {
  item: DrawnItem;
  anchor: { current: HTMLElement };
  /** Each place the card opens in is a card of its own, so it is placed afresh. */
  place: number;
  isFocused: boolean;
}

function TimelineGrid({
  "aria-label": ariaLabel,
  scale = "week",
  rows,
  groups,
  rowLabel,
  closedDays,
  onAction,
  onRowAction,
  dates,
  copy,
}: Omit<TimelineProps, "labels"> & {
  dates: NonNullable<ReturnType<typeof dateScale>>;
  copy: TimelineLabels;
}) {
  const locale = useVultoLocale();
  const isRtl = useLocale().direction === "rtl";
  const today = readDay(useToday());
  const id = useId();
  const scroll = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);

  const todayAt = useMemo(
    () => (dates.has(today) ? dates.at(today) : null),
    [dates, today],
  );
  const header = useMemo(
    () => scaleHeader(dates, scale, locale, todayAt),
    [dates, scale, locale, todayAt],
  );
  const context = useMemo(
    () => ({ dates, scale, locale, labels: copy }),
    [dates, scale, locale, copy],
  );
  const closed = useMemo(() => drawClosed(closedDays, context), [closedDays, context]);
  const sections = useMemo(
    () =>
      [...(rows?.length ? [{ id: "", label: "", rows }] : []), ...(groups ?? [])].map(
        (group) => ({ group, rows: group.rows.map((row) => drawRow(row, context)) }),
      ),
    [rows, groups, context],
  );
  const drawnRows = useMemo(
    () => sections.flatMap((section) => section.rows),
    [sections],
  );
  const items = useMemo(
    () => new Map(drawnRows.flatMap((row) => row.items.map((item) => [item.key, item]))),
    [drawnRows],
  );

  // One tab stop: the row or item that had focus last, or the first row.
  const [stop, setStop] = useState<{ row: Key; item: Key | null } | null>(null);
  const stopRow = drawnRows.find(({ row }) => row.id === stop?.row) ?? drawnRows[0];
  const stopItem = stopRow?.items.some(({ key }) => key === stop?.item)
    ? stop?.item
    : null;

  useLayoutEffect(() => {
    const [view, track] = [scroll.current, layer.current];
    if (!view || !track || todayAt === null) return;
    const room = view.clientWidth - (view.scrollWidth - track.offsetWidth);
    const start = (todayAt / dates.length) * track.offsetWidth - room * todayShare;
    view.scrollLeft = Math.max(0, start) * (isRtl ? -1 : 1);
  }, [todayAt, dates, scale, isRtl]);

  // After the first scroll above, and again when the density, the font or the frame changes.
  useLayoutEffect(() => {
    const view = scroll.current;
    if (!view) return undefined;
    fitLabels(view, isRtl);
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => fitLabels(view, isRtl));
    const parts = ".vps-timeline__dates, .vps-timeline__corner, .vps-timeline__part-text";
    for (const element of [view, ...view.querySelectorAll(parts)])
      observer.observe(element);
    return () => observer.disconnect();
  }, [header, isRtl]);

  const [card, setCard] = useState<Card | null>(null);
  const [isCardOpen, setCardOpen] = useCoverableOpenState(undefined, false, undefined);
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hover.current), []);
  const showCard = useCallback(
    (element: HTMLElement, isFocused: boolean) => {
      const item = items.get(element.dataset["key"] ?? "");
      if (!item) return;
      setCard((last) => ({
        item,
        anchor: { current: element },
        place: (last?.place ?? 0) + 1,
        isFocused,
      }));
      setCardOpen(true);
    },
    [items, setCardOpen],
  );
  const hideCard = () => {
    clearTimeout(hover.current);
    setCardOpen(false);
  };

  const focusRow = (row: HTMLElement | undefined) => {
    row?.focus({ preventScroll: true });
    row?.querySelector(labelSelector)?.scrollIntoView?.({ block: "nearest" });
  };
  const focusItem = (item: HTMLElement | undefined) => {
    item?.focus({ preventScroll: true });
    item?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };

  const onFocus = (event: FocusEvent) => {
    const row = closestIn(event.target, rowSelector);
    const item = closestIn(event.target, itemSelector);
    if (!row) return;
    setStop({ row: row.dataset["key"] ?? "", item: item?.dataset["key"] ?? null });
    if (item) showCard(item, true);
    else hideCard();
  };

  const act = (target: EventTarget) => {
    const row = closestIn(target, rowSelector)?.dataset["key"];
    const item = closestIn(target, itemSelector)?.dataset["key"];
    if (row === undefined) return;
    if (item === undefined) onRowAction?.(row);
    else onAction?.(item, row);
  };

  const onClick = (event: MouseEvent) => {
    const item = closestIn(event.target, itemSelector);
    if (item) item.focus({ preventScroll: true });
    else closestIn(event.target, rowSelector)?.focus({ preventScroll: true });
    if (item || closestIn(event.target, labelSelector)) act(event.target);
  };

  const onPointerOver = (event: PointerEvent) => {
    const item = closestIn(event.target, itemSelector);
    if (event.pointerType === "touch" || item === card?.anchor.current) return;
    clearTimeout(hover.current);
    if (item) hover.current = setTimeout(() => showCard(item, false), tooltipOpenDelay);
    else if (!card?.isFocused) setCardOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey) return;
    const row = closestIn(event.target, rowSelector);
    if (!row) return;
    const item = closestIn(event.target, itemSelector);
    const all = [...event.currentTarget.querySelectorAll<HTMLElement>(rowSelector)];
    const inRow = [...row.querySelectorAll<HTMLElement>(itemSelector)];
    const at = all.indexOf(row);
    const itemAt = item ? inRow.indexOf(item) : -1;
    const toRow = (index: number) =>
      focusRow(all[Math.max(0, Math.min(index, all.length - 1))]);
    // Before the first bar is the row itself.
    const toItem = (index: number) => {
      if (index < 0) focusRow(row);
      else focusItem(inRow[Math.min(index, inRow.length - 1)]);
    };
    const isWhole = event.ctrlKey || event.metaKey || !item;
    const moves: Record<string, () => void> = {
      ArrowDown: () => toRow(at + 1),
      ArrowUp: () => toRow(at - 1),
      PageDown: () => toRow(at + pageStep),
      PageUp: () => toRow(at - pageStep),
      ArrowRight: () => toItem(isRtl ? itemAt - 1 : itemAt + 1),
      ArrowLeft: () => toItem(isRtl ? itemAt + 1 : itemAt - 1),
      Home: () => (isWhole ? toRow(0) : toItem(0)),
      End: () => (isWhole ? toRow(all.length - 1) : toItem(inRow.length - 1)),
      Enter: () => act(event.target),
      " ": () => act(event.target),
    };
    if (event.key === "Escape" && isCardOpen) {
      event.stopPropagation();
      hideCard();
      return;
    }
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    move();
  };

  const range = [dates.first, dates.last]
    .map((day) =>
      formatDayNumber(day, locale, { day: "numeric", month: "short", year: "numeric" }),
    )
    .join(" to ");
  const todayText =
    today === null
      ? ""
      : formatDayNumber(today, locale, { day: "numeric", month: "short" });

  return (
    <div
      ref={scroll}
      className="vps-timeline__scroll"
      data-scale={scale}
      style={vars({ days: dates.length, "week-share": weekShare[scale] })}
      onScroll={(event) => {
        fitLabels(event.currentTarget, isRtl);
        // The card keeps to its bar: a scroll from the arrow keys moves it, another closes it.
        if (card?.isFocused && isCardOpen) showCard(card.anchor.current, true);
        else hideCard();
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- the roving tab stop is on the rows and their bars, per the WAI-ARIA grid pattern */}
      <div
        className="vps-timeline__table"
        role="grid"
        aria-label={ariaLabel}
        onClick={onClick}
        onFocus={onFocus}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) hideCard();
        }}
        onKeyDownCapture={(event) => handleRowKeys(event)}
        onKeyDown={onKeyDown}
        onPointerOver={onPointerOver}
        onPointerLeave={() => {
          clearTimeout(hover.current);
          if (!card?.isFocused) setCardOpen(false);
        }}
      >
        <div className="vps-timeline__header" role="row">
          <div className="vps-timeline__corner" role="columnheader">
            {rowLabel}
          </div>
          <div className="vps-timeline__dates" role="columnheader">
            <VisuallyHidden>
              {[
                range,
                ...(todayAt === null ? [] : [`${copy.today} ${todayText}`]),
                ...closed.map(({ text }) => text),
              ].join(". ")}
            </VisuallyHidden>
            <div aria-hidden="true">
              <ScaleLine parts={header.groups} name="group" />
              <ScaleLine parts={header.ticks} name="tick" />
              {closed.map((span) => (
                <span
                  key={span.text}
                  className="vps-timeline__closed"
                  style={vars({ from: span.from, length: span.length })}
                  title={span.text}
                />
              ))}
              {todayAt === null ? null : (
                <span
                  className="vps-timeline__today-label"
                  style={vars({ from: todayAt })}
                >
                  {todayText}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="vps-timeline__body" role="presentation">
          <div ref={layer} className="vps-timeline__layer" aria-hidden="true">
            {header.ticks.map(({ day, from }) => (
              <span key={day} className="vps-timeline__line" style={vars({ from })} />
            ))}
            {closed.map((span) => (
              <span
                key={span.text}
                className="vps-timeline__closed"
                style={vars({ from: span.from, length: span.length })}
              />
            ))}
            {todayAt === null ? null : (
              <span className="vps-timeline__today" style={vars({ from: todayAt })} />
            )}
          </div>
          {sections.map(({ group, rows: drawn }, index) => {
            const headingId = `${id}-${index}`;
            return (
              <div
                key={group.id}
                className="vps-timeline__group"
                role="rowgroup"
                aria-labelledby={group.label ? headingId : undefined}
              >
                {group.label ? (
                  <div className="vps-timeline__heading" role="row">
                    <div
                      id={headingId}
                      className="vps-timeline__heading-label"
                      role="rowheader"
                    >
                      <span className="vps-timeline__name">{group.label}</span>{" "}
                      <span className="vps-timeline__count">{drawn.length}</span>
                    </div>
                  </div>
                ) : null}
                {drawn.map((row) => (
                  <Row
                    key={row.row.id}
                    drawn={row}
                    stop={row === stopRow ? (stopItem ?? "") : null}
                    hasAction={onAction !== undefined}
                    hasRowAction={onRowAction !== undefined}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      {card && isCardOpen ? (
        <TooltipTriggerStateContext value={cardState}>
          <AriaTooltip
            key={card.place}
            className="vps-tooltip"
            placement="top"
            triggerRef={card.anchor}
            data-react-aria-top-layer="true"
          >
            <TooltipContent label={card.item.label} rows={card.item.details} />
          </AriaTooltip>
        </TooltipTriggerStateContext>
      ) : null}
    </div>
  );
}

function ScaleLine({ parts, name }: { parts: readonly ScalePart[]; name: string }) {
  return (
    <div className="vps-timeline__scale" data-line={name}>
      {parts.map(({ day, length, labels }) => (
        <span key={day} className="vps-timeline__part" style={vars({ length })}>
          <span className="vps-timeline__part-label">
            {labels.map((label) => (
              <span key={label} className="vps-timeline__part-text">
                {label}
              </span>
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

/** A row. It draws again only when its own data or its own tab stop changes. */
const Row = memo(function Row({
  drawn: { row, items, lanes, closed, text },
  stop,
  hasAction,
  hasRowAction,
}: {
  drawn: DrawnRow;
  /** The item that is the tab stop, "" for the row itself, or null for neither. */
  stop: Key | null;
  hasAction: boolean;
  hasRowAction: boolean;
}) {
  const id = useId();
  return (
    <div
      className="vps-timeline__row vps-timeline__row--data"
      role="row"
      data-key={row.id}
      tabIndex={stop === "" ? tabStop : notATabStop}
      aria-labelledby={`${id}-name`}
      aria-describedby={text ? `${id}-text` : undefined}
      style={vars({ lanes })}
    >
      <div
        className="vps-timeline__label"
        role="rowheader"
        data-pressable={hasRowAction ? "" : undefined}
      >
        {row.leading ? (
          <span className="vps-timeline__leading" aria-hidden="true">
            {row.leading}
          </span>
        ) : null}
        <span className="vps-timeline__text">
          <span id={`${id}-name`} className="vps-timeline__name" title={row.label}>
            {row.label}
          </span>
          {row.description ? (
            <span className="vps-timeline__description" title={row.description}>
              {row.description}
            </span>
          ) : null}
        </span>
        <span id={`${id}-text`} hidden>
          {text}
        </span>
      </div>
      <div className="vps-timeline__track" role="presentation">
        {closed.map((span) => (
          <span
            key={span.text}
            className="vps-timeline__closed"
            style={vars({ from: span.from, length: span.length })}
            title={span.text}
          />
        ))}
        {items.map((item) => (
          <div
            key={item.key}
            className="vps-timeline__item"
            role="gridcell"
            data-key={item.key}
            data-place={item.place}
            data-marker={item.marker?.kind}
            data-pressable={hasAction ? "" : undefined}
            tabIndex={stop === item.key ? tabStop : notATabStop}
            aria-label={item.text}
            style={vars({ from: item.from, length: item.length, lane: item.lane })}
          >
            <ItemContent item={item} />
          </div>
        ))}
      </div>
    </div>
  );
});

function ItemContent({ item }: { item: DrawnItem }) {
  const { bar, marker, place, label } = item;
  const text = (
    <span className="vps-timeline__item-label">
      {bar?.kind === "over" ? (
        <Icon
          icon={bar.isAcknowledged ? Check : TriangleAlert}
          size="sm"
          color="inherit"
        />
      ) : null}
      <span className="vps-timeline__item-text">{label}</span>
    </span>
  );
  if (marker) {
    return (
      <>
        <span className="vps-timeline__marker">
          {marker.kind === "due" ? (
            <Icon icon={AlarmClock} size="sm" color="inherit" />
          ) : (
            <span className="vps-timeline__diamond" />
          )}
        </span>
        {text}
      </>
    );
  }
  return (
    <>
      <span
        className="vps-bar vps-cat vps-timeline__bar"
        data-kind={bar?.kind}
        data-color={bar?.color}
        data-starts-before={item.startsBefore ? "" : undefined}
        data-ends-after={item.endsAfter ? "" : undefined}
      >
        {place === "inside" ? text : null}
      </span>
      {place === "inside" ? null : text}
    </>
  );
}
