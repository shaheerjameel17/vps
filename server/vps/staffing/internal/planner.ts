import { staffing } from "@vps/contracts";
import { scopeFilter } from "@vps/server-platform/authz";
import { handleQuery, pageBy } from "@vps/server-platform/kernel";
import { conflictsIn } from "@vps/domain";
import { closedReason, listAllocations, loadOf } from "./load";
import type { Tables } from "./tables";
import { byWeek, effortOf, roleRef, sum, uniqueProjects, windowOf } from "./view";

const planner = handleQuery(staffing.planner, async ({ unitOfWork, actor }, input) => {
  const { weeks, startDate, endDate } = await windowOf(unitOfWork, input);
  const page = pageBy(
    { value: "person.fullName", id: "person.id" },
    { ...input, sort: "fullName" },
  );
  const people = await unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory as person")
    .leftJoin("people.resourceDirectory as resource", (join) =>
      join
        .onRef("resource.orgId", "=", "person.orgId")
        .onRef("resource.id", "=", "person.id"),
    )
    .leftJoin("people.roleDirectory as role", (join) =>
      join
        .onRef("role.orgId", "=", "resource.orgId")
        .onRef("role.id", "=", "resource.primaryRoleId"),
    )
    .select([
      "person.id",
      "person.publicId",
      "person.fullName",
      "role.id as roleId",
      "role.name as roleName",
    ])
    .where(
      scopeFilter(actor, "staffing.view", {
        organization: "person.orgId",
        person: "person.id",
      }),
    )
    // Whoever works here on some day of the window.
    .where((on) =>
      on.and([
        on.or([
          on("person.startDate", "is", null),
          on("person.startDate", "<=", endDate),
        ]),
        on.or([on("person.endDate", "is", null), on("person.endDate", ">=", startDate)]),
      ]),
    )
    .where(page.condition)
    .orderBy("person.fullName")
    .orderBy("person.id")
    .limit(page.limit)
    .execute();
  const shown = people.slice(0, input.limit).map(({ id }) => id);
  const rows = await listAllocations(unitOfWork, {
    personIds: shown,
    dates: { startDate, endDate },
  });
  const loads = await loadOf(unitOfWork, {
    personIds: shown,
    startDate,
    endDate,
    allocations: rows,
  });
  return {
    weeks,
    projects: uniqueProjects(rows),
    ...page.toPage(
      people,
      (row) => [row.fullName, row.id],
      ({ id, publicId, fullName, ...role }) => {
        const { capacity = [], days = [], work = [] } = loads.get(id) ?? {};
        const accepted = new Set(
          work.flatMap((row) => row.overallocationAck?.conflictingDates ?? []),
        );
        return {
          person: { id, publicId, fullName },
          role: roleRef(role),
          days: {
            capacity: days.map((day) => day.capacity),
            committed: days.map((day) => day.committed),
            tentative: days.map((day) => day.tentative),
            availability: days.map((day) => day.availability),
          },
          closedDays: capacity.flatMap((day) => {
            const reason = closedReason(day);
            return reason ? [{ date: day.date, reason }] : [];
          }),
          weeks: byWeek(days).map((week) => {
            const over = conflictsIn(week);
            return {
              capacity: sum(week.map((day) => day.capacity)),
              committed: sum(week.map((day) => day.committed)),
              tentative: sum(week.map((day) => day.tentative)),
              availability: sum(week.map((day) => day.availability)),
              overDays: over.map(({ date, excess }) => ({ date, excess })),
              isAcknowledged:
                over.length > 0 && over.every(({ date }) => accepted.has(date)),
            };
          }),
          allocations: work.map((row) => ({
            id: row.id,
            projectId: row.project.id,
            ...effortOf(row),
            weeks: byWeek(days).map((week) =>
              sum(week.map(({ date }) => row.load[date] ?? 0)),
            ),
          })),
        };
      },
    ),
  };
});

export const plannerQueries = [planner];
