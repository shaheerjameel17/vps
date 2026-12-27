import { people } from "@vps/contracts";
import { can, scopeFilter } from "@vps/server-platform/authz";
import { organizationSettings } from "@vps/server-platform/tenancy";
import {
  AppError,
  handleQuery,
  pageBy,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { addDays, dateIn, weekStartOf, type BusinessDate } from "@vps/domain";
import { sql } from "kysely";
import type { z } from "zod";
import { capacityOf } from "./capacity";
import { requireRole } from "./roles";
import type { Tables } from "./tables";

type DirectoryRequest = z.output<typeof people.people.input>;

const weekdays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

/**
 * What everybody sees: the name and work email of active colleagues (GOV-006 D-081). The
 * query reads no other field, apart from a one-way key for the order of equal names, because
 * the cursor would otherwise hand out the person's id.
 */
async function listColleagues(unitOfWork: UnitOfWork, input: DirectoryRequest) {
  // A filter on a field that is not shown would tell who matches it.
  if (input.status !== undefined || input.roleId !== undefined) {
    throw new AppError("FORBIDDEN");
  }
  const page = pageBy({ value: "person.fullName", id: "person.key" }, input);
  const rows = await unitOfWork
    .tables<Tables>()
    .selectFrom((from) =>
      from
        .selectFrom("tenancy.personDirectory")
        .select(["fullName", "workEmail"])
        .select(
          sql<string>`overlay(overlay(
          md5('directory ' || id::text) placing '8' from 13) placing '8' from 17)::uuid`.as(
            "key",
          ),
        )
        .where("orgId", "=", unitOfWork.organizationId)
        .where("status", "=", "active")
        .as("person"),
    )
    .selectAll()
    .where(page.condition)
    .orderBy("person.fullName", page.direction)
    .orderBy("person.key", page.direction)
    .limit(page.limit)
    .execute();
  return page.toPage(
    rows,
    (row) => [row.fullName, row.key],
    ({ fullName, workEmail }) => ({ fullName, workEmail }),
  );
}

const directory = handleQuery(
  people.people,
  async ({ unitOfWork, actor, clock }, input) => {
    const organizationId = unitOfWork.organizationId;
    if (!can(actor, "people.profile.edit", { organizationId })) {
      return listColleagues(unitOfWork, input);
    }
    const { status, roleId } = input;
    if (roleId !== undefined) await requireRole(unitOfWork, roleId);
    const page = pageBy({ value: "person.fullName", id: "person.id" }, input);
    const { reportingTimezone, weekStart } = await organizationSettings(unitOfWork);
    const today = dateIn(reportingTimezone, clock.now());
    const rows = await selectPeople(unitOfWork)
      .leftJoin("people.workingPattern as pattern", (join) =>
        join
          .onRef("pattern.orgId", "=", "person.orgId")
          .onRef("pattern.personId", "=", "person.id")
          .on("pattern.effectiveFrom", "<=", today)
          .on((on) =>
            on.or([
              on("pattern.effectiveTo", "is", null),
              on("pattern.effectiveTo", ">", today),
            ]),
          ),
      )
      .select("pattern.minutes as pattern")
      .select((from) => {
        const timeOff = from
          .selectFrom("people.timeOff as timeOff")
          .whereRef("timeOff.orgId", "=", "person.orgId")
          .whereRef("timeOff.personId", "=", "person.id")
          .where("timeOff.endDate", ">=", today);
        return [
          timeOff
            .where("timeOff.status", "=", "approved")
            .select(
              sql<{
                startDate: string;
                endDate: string;
              }>`json_build_object('startDate', time_off.start_date, 'endDate', time_off.end_date)`.as(
                "span",
              ),
            )
            .orderBy("timeOff.startDate")
            .limit(1)
            .as("nextTimeOff"),
          timeOff
            .where("timeOff.status", "=", "pending")
            .select(sql<number>`count(*)::int`.as("count"))
            .as("pendingTimeOff"),
        ];
      })
      .where("person.orgId", "=", organizationId)
      .$if(status !== undefined, (query) =>
        query.where("person.status", "=", status ?? "active"),
      )
      .$if(roleId !== undefined, (query) =>
        query.where("profile.primaryRoleId", "=", roleId ?? null),
      )
      .where(page.condition)
      .orderBy("person.fullName", page.direction)
      .orderBy("person.id", page.direction)
      .limit(page.limit)
      .execute();
    const monday = weekStartOf(today, weekdays.indexOf(weekStart));
    const week = await capacityOf(
      unitOfWork,
      rows.map(({ id }) => id),
      monday,
      addDays(monday, 6),
    );
    return page.toPage(
      rows,
      (row) => [row.fullName, row.id],
      ({ nextTimeOff, pendingTimeOff, pattern, ...row }) => ({
        ...toView(row),
        pattern,
        weekCapacity: (week.get(row.id) ?? []).reduce(
          (total, day) => total + day.capacity,
          0,
        ),
        nextTimeOff,
        pendingTimeOff: pendingTimeOff ?? 0,
      }),
    );
  },
);

/** People with their main role. The caller adds the organization and the scope. */
function selectPeople(unitOfWork: UnitOfWork) {
  return unitOfWork
    .tables<Tables>()
    .selectFrom("tenancy.personDirectory as person")
    .leftJoin("people.resourceProfile as profile", (join) =>
      join
        .onRef("profile.orgId", "=", "person.orgId")
        .onRef("profile.id", "=", "person.id"),
    )
    .leftJoin("people.role as role", (join) =>
      join
        .onRef("role.orgId", "=", "profile.orgId")
        .onRef("role.id", "=", "profile.primaryRoleId"),
    )
    .select([
      "person.id",
      "person.publicId",
      "person.fullName",
      "person.workEmail",
      "person.employmentType",
      "person.status",
      "person.startDate",
      "person.endDate",
      "role.id as roleId",
      "role.name as roleName",
    ]);
}
type PersonRow = Awaited<ReturnType<ReturnType<typeof selectPeople>["execute"]>>[number];

const toView = ({ roleId, roleName, ...row }: PersonRow) => ({
  ...row,
  employmentType: row.employmentType as "employee",
  status: row.status as "active",
  primaryRole:
    roleId !== null && roleName !== null ? { id: roleId, name: roleName } : null,
});

const person = handleQuery(
  people.person,
  async ({ unitOfWork, actor, clock }, { publicId }) => {
    const row = await selectPeople(unitOfWork)
      .where(
        scopeFilter(actor, "people.profile.edit", {
          organization: "person.orgId",
          person: "person.id",
        }),
      )
      .where("person.publicId", "=", publicId)
      .executeTakeFirst();
    if (!row) throw new AppError("NOT_FOUND");
    const tables = unitOfWork.tables<Tables>();
    const orgId = unitOfWork.organizationId;
    const patterns = await tables
      .selectFrom("people.workingPattern")
      .select(["id", "effectiveFrom", "timezone as timeZone", "minutes", "version"])
      .where("orgId", "=", orgId)
      .where("personId", "=", row.id)
      .orderBy("effectiveFrom", "desc")
      .execute();
    const calendars = await tables
      .selectFrom("people.calendarAssignment as assignment")
      .innerJoin("people.holidayCalendar as calendar", (join) =>
        join
          .onRef("calendar.orgId", "=", "assignment.orgId")
          .onRef("calendar.id", "=", "assignment.calendarId"),
      )
      .select(["calendar.id", "calendar.name", "assignment.effectiveFrom"])
      .where("assignment.orgId", "=", orgId)
      .where("assignment.personId", "=", row.id)
      .orderBy("assignment.effectiveFrom", "desc")
      .execute();
    const timeOff = await tables
      .selectFrom("people.timeOff")
      .select(["id", "startDate", "endDate", "minutesPerDay", "status", "version"])
      .where("orgId", "=", orgId)
      .where("personId", "=", row.id)
      .orderBy("startDate", "desc")
      .orderBy("id")
      .limit(100)
      .execute();
    return {
      ...toView(row),
      today: await todayWith(unitOfWork, patterns, clock.now()),
      workingPatterns: patterns,
      holidayCalendars: calendars,
      timeOff: timeOff.map((entry) => ({ ...entry, status: entry.status as "pending" })),
    };
  },
);

/** Today in the time zone of the pattern that holds now, or else the workspace's own. */
async function todayWith(
  unitOfWork: UnitOfWork,
  patterns: readonly { effectiveFrom: BusinessDate; timeZone: string }[],
  now: Date,
): Promise<BusinessDate> {
  // Newest first, so the first that has started there is the current one.
  const current = patterns.find(
    ({ effectiveFrom, timeZone }) => effectiveFrom <= dateIn(timeZone, now),
  );
  const timeZone =
    current?.timeZone ??
    (await organizationSettings(unitOfWork)).schedulingTimezoneDefault;
  return dateIn(timeZone, now);
}

/** Today where a person works, for dates that are theirs (DOM-006 §3). */
export async function todayOf(
  unitOfWork: UnitOfWork,
  personId: string,
  now: Date,
): Promise<BusinessDate> {
  const patterns = await unitOfWork
    .tables<Tables>()
    .selectFrom("people.workingPattern")
    .select(["effectiveFrom", "timezone as timeZone"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("personId", "=", personId)
    .orderBy("effectiveFrom", "desc")
    .execute();
  return todayWith(unitOfWork, patterns, now);
}

export const directoryQueries = [directory, person];
