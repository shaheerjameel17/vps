import { staffing } from "@vps/contracts";
import type { QueryResult } from "@vps/api-client";
import { daysText, shiftDay, shortDay, todayHere } from "@vps/api-client/format";
import { useActiveMembership, useApiPages, useApiQuery } from "@vps/api-client/react";
import {
  Button,
  EmptyState,
  formatDuration,
  PageTitle,
  parsePlannerCellKey,
  PlannerGrid,
  SegmentedControl,
  Switch,
  Users,
  type PlannerCell,
  type PlannerRow,
  type PlannerRowGroup,
  type PlannerWeek,
} from "@vps/ui";
import { useDeferredValue, useMemo, useState } from "react";
import { AllocateDialog, type AllocateRequest } from "./AllocateDialog";
import { WeeksNavigation } from "./parts";
import { closedReasons, day, isTentative } from "./text";

type PlannerPart = QueryResult<typeof staffing.planner>;
type Needs = QueryResult<typeof staffing.unfilledNeeds>;
type Grouping = "role" | "none";

const windowDays = 12 * 7;
const unfilledRow = (roleId: string) => `unfilled:${roleId}`;

/** Everybody for twelve weeks: what they can work, what they are booked for, what is open. */
export function PlannerPage() {
  const { capabilities } = useActiveMembership();
  const [startDate, setStartDate] = useState(todayHere);
  const [grouping, setGrouping] = useState<Grouping>("role");
  const [showTentative, setShowTentative] = useState(true);
  const [request, setRequest] = useState<AllocateRequest | null>(null);
  // The weeks before stay on screen until the next ones have arrived.
  const shown = useDeferredValue(startDate);
  const { pages, hasMore, isLoadingMore, loadMore } = useApiPages(staffing.planner, {
    startDate: shown,
  });
  const needs = useApiQuery(staffing.unfilledNeeds, { startDate: shown });

  const weeks = useMemo(() => weeksOf(needs.weeks, pages), [needs.weeks, pages]);
  const groups = useMemo(
    () => groupsOf(pages, needs, grouping, showTentative),
    [pages, needs, grouping, showTentative],
  );

  const mayAllocate = capabilities.includes("staffing.allocation.manage");
  function allocate(cellKey: string): void {
    const cell = parsePlannerCellKey(cellKey);
    if (!cell) return;
    const { rowId, weekId } = cell;
    const need = needs.items
      .find(({ role }) => unfilledRow(role.id) === rowId)
      ?.needs.find((entry) => overlaps(entry, weekId));
    const next: AllocateRequest = need
      ? {
          projectId: need.project.id,
          needId: need.id,
          startDate: need.startDate,
          endDate: need.endDate,
        }
      : { personId: rowId, startDate: weekId, endDate: shiftDay(weekId, 6) };
    // Once the details have closed and given the focus back to their cell.
    setTimeout(() => setRequest(next));
  }

  const [first, last] = [needs.weeks[0], needs.weeks.at(-1)];
  return (
    <div className="admin-page">
      <PageTitle
        title="Planner"
        description="What everybody is booked for, against the time they have."
        actions={
          mayAllocate ? (
            <Button variant="primary" onPress={() => setRequest({})}>
              Allocate
            </Button>
          ) : null
        }
      />
      <div className="planner">
        <div className="bar">
          <SegmentedControl
            aria-label="Group by"
            items={[
              { id: "role", label: "By role" },
              { id: "none", label: "No grouping" },
            ]}
            selectedKey={grouping}
            onSelectionChange={(key) => setGrouping(key as Grouping)}
          />
          <Switch isSelected={showTentative} onChange={setShowTentative}>
            Show tentative
          </Switch>
          <WeeksNavigation
            text={first && last ? daysText(first, shiftDay(last, 6)) : ""}
            onMove={(step) => setStartDate((now) => shiftDay(now, step * windowDays))}
          />
        </div>
        <PlannerGrid
          aria-label="Resource planner"
          showLegend
          showTotals
          totalsLabel="Planned utilization"
          isPending={shown !== startDate}
          weeks={weeks}
          groups={groups}
          {...(mayAllocate ? { onAction: allocate, actionLabel: "Allocate" } : {})}
          renderEmptyState={() => (
            <EmptyState
              icon={Users}
              title="Nobody to plan yet"
              description="Add people, and their weeks show here."
              link={{ label: "Go to People", href: "/people" }}
            />
          )}
        />
        {hasMore ? (
          <div>
            <Button onPress={loadMore} isPending={isLoadingMore}>
              Show more people
            </Button>
          </div>
        ) : null}
      </div>
      {request ? (
        <AllocateDialog request={request} onClose={() => setRequest(null)} />
      ) : null}
    </div>
  );
}

const overlaps = (need: { startDate: string; endDate: string }, week: string) =>
  need.startDate <= shiftDay(week, 6) && need.endDate >= week;

const weeksOf = (
  weeks: readonly string[],
  pages: readonly PlannerPart[],
): PlannerWeek[] =>
  weeks.map((start, index) => ({
    id: start,
    startDate: day(start),
    label: shortDay(start),
    rangeLabel: daysText(start, shiftDay(start, 6)),
    // Of everybody on screen, like the line of totals; each cell has its person's own.
    capacityMinutes: pages
      .flatMap(({ items }) => items)
      .reduce((sum, { weeks: own }) => sum + (own[index]?.capacity ?? 0), 0),
  }));

function groupsOf(
  pages: readonly PlannerPart[],
  needs: Needs,
  grouping: Grouping,
  showTentative: boolean,
): PlannerRowGroup[] {
  const people = new Map<string, { label: string; rows: PlannerRow[] }>();
  for (const page of pages) {
    const projects = new Map(page.projects.map((project) => [project.id, project]));
    for (const item of page.items) {
      const label = grouping === "none" ? "People" : (item.role?.name ?? "No role");
      const group = people.get(label) ?? { label, rows: [] };
      people.set(label, group);
      group.rows.push({
        id: item.person.id,
        name: item.person.fullName,
        ...(item.role ? { subtitle: item.role.name } : {}),
        cells: Object.fromEntries(
          item.weeks.map((week, index) => [
            page.weeks[index] ?? "",
            cellOf(item, week, index, page.weeks[index] ?? "", projects, showTentative),
          ]),
        ),
      });
    }
  }
  const open = needs.items.map(({ role, committed, tentative, needs: entries }) => ({
    id: unfilledRow(role.id),
    name: role.name,
    subtitle: [...new Set(entries.map(({ project }) => project.code))].join(", "),
    kind: "unfilled" as const,
    cells: Object.fromEntries(
      needs.weeks.map((week, index) => [
        week,
        {
          committedMinutes: committed[index] ?? 0,
          ...(showTentative ? { tentativeMinutes: tentative[index] ?? 0 } : {}),
        },
      ]),
    ),
  }));
  const groups = [...people.values()]
    .sort((a, b) => a.label.localeCompare(b.label))
    .map(({ label, rows }) => ({ id: `people:${label}`, label, rows }));
  return open.length > 0
    ? [{ id: "unfilled", label: "Unfilled needs", rows: open }, ...groups]
    : groups;
}

function cellOf(
  { allocations, closedDays }: PlannerPart["items"][number],
  week: PlannerPart["items"][number]["weeks"][number],
  index: number,
  start: string,
  projects: ReadonlyMap<string, PlannerPart["projects"][number]>,
  showTentative: boolean,
): PlannerCell {
  const end = shiftDay(start, 6);
  return {
    capacityMinutes: week.capacity,
    committedMinutes: week.committed,
    ...(showTentative ? { tentativeMinutes: week.tentative } : {}),
    isAcknowledged: week.isAcknowledged,
    allocations: allocations.flatMap(({ id, projectId, weeks }) => {
      const project = projects.get(projectId);
      const minutes = weeks[index] ?? 0;
      if (!project || minutes === 0) return [];
      if (isTentative(project) && !showTentative) return [];
      return [
        {
          id,
          project: project.name,
          projectKey: project.code,
          minutes,
          isTentative: isTentative(project),
        },
      ];
    }),
    closedDays: closedDays
      .filter(({ date }) => date >= start && date <= end)
      .map(({ date, reason }) => ({ date: day(date), label: closedReasons[reason] })),
    overDays: week.overDays.map(({ date, excess }) => ({
      date: day(date),
      label: `${formatDuration(excess)} over`,
    })),
  };
}
