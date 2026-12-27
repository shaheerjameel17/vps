import { people } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  handleQuery,
  violates,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { createWithId, markChanged } from "../../shared/public";
import { changeEffectiveDates } from "./effective-dates";
import { lockResources, requireEditor } from "./profiles";
import type { Tables } from "./tables";

async function orNameInUse<Result>(write: Promise<Result>): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (
      violates(error, "holiday_calendar_org_id_name_key") ||
      violates(error, "holiday_calendar_closures")
    ) {
      throw new AppError("NAME_IN_USE");
    }
    throw error;
  }
}

async function requireCalendar(unitOfWork: UnitOfWork, id: string): Promise<string> {
  const calendar = await unitOfWork
    .tables<Tables>()
    .selectFrom("people.holidayCalendar")
    .select("kind")
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", id)
    .executeTakeFirst();
  if (!calendar) throw new AppError("NOT_FOUND");
  return calendar.kind;
}

const createHolidayCalendar = handleCommand(
  people.createHolidayCalendar,
  async ({ unitOfWork, actor }, { holidayCalendarId, name, kind }) => {
    requireEditor(actor, unitOfWork);
    const orgId = unitOfWork.organizationId;
    await orNameInUse(
      createWithId(
        unitOfWork
          .tables<Tables>()
          .insertInto("people.holidayCalendar")
          .values({ id: holidayCalendarId, orgId, name, kind })
          .execute(),
        { table: "holiday_calendar", field: "holidayCalendarId" },
      ),
    );
    return {
      result: { holidayCalendarId },
      audit: {
        targetIds: [holidayCalendarId],
        changes: { name: { to: name }, kind: { to: kind } },
      },
    };
  },
);

const renameHolidayCalendar = handleCommand(
  people.renameHolidayCalendar,
  async ({ unitOfWork, actor }, { holidayCalendarId, name }) => {
    requireEditor(actor, unitOfWork);
    const renamed = await orNameInUse(
      unitOfWork
        .tables<Tables>()
        .updateTable("people.holidayCalendar")
        .set({ name })
        .where("orgId", "=", unitOfWork.organizationId)
        .where("id", "=", holidayCalendarId)
        .returning("id")
        .executeTakeFirst(),
    );
    if (!renamed) throw new AppError("NOT_FOUND");
    return {
      result: { holidayCalendarId },
      audit: { targetIds: [holidayCalendarId], changes: { name: { to: name } } },
    };
  },
);

const setHoliday = handleCommand(
  people.setHoliday,
  async ({ unitOfWork, actor }, { holidayCalendarId, ...holiday }) => {
    requireEditor(actor, unitOfWork);
    await requireCalendar(unitOfWork, holidayCalendarId);
    const { name, minutesOff } = holiday;
    await unitOfWork
      .tables<Tables>()
      .insertInto("people.holiday")
      .values({
        orgId: unitOfWork.organizationId,
        calendarId: holidayCalendarId,
        ...holiday,
      })
      .onConflict((conflict) =>
        conflict
          .columns(["orgId", "calendarId", "date"])
          .doUpdateSet({ name, minutesOff, removedAt: null }),
      )
      .execute();
    return {
      result: { holidayCalendarId },
      audit: {
        targetIds: [holidayCalendarId],
        changes: Object.fromEntries(
          Object.entries(holiday).map(([field, to]) => [field, { to }]),
        ),
      },
    };
  },
);

const removeHoliday = handleCommand(
  people.removeHoliday,
  async ({ unitOfWork, actor, clock }, { holidayCalendarId, date }) => {
    requireEditor(actor, unitOfWork);
    await requireCalendar(unitOfWork, holidayCalendarId);
    await unitOfWork
      .tables<Tables>()
      .updateTable("people.holiday")
      .set({ removedAt: clock.now() })
      .where("orgId", "=", unitOfWork.organizationId)
      .where("calendarId", "=", holidayCalendarId)
      .where("date", "=", date)
      .execute();
    return {
      result: { holidayCalendarId },
      audit: {
        targetIds: [holidayCalendarId],
        changes: { date: { from: date, to: null } },
      },
    };
  },
);

const assignHolidayCalendar = handleCommand(
  people.assignHolidayCalendar,
  async ({ unitOfWork, actor }, { personId, holidayCalendarId, effectiveFrom }) => {
    requireEditor(actor, unitOfWork);
    // The closures apply to everybody already.
    if ((await requireCalendar(unitOfWork, holidayCalendarId)) === "closures") {
      throw new AppError("NOT_FOUND");
    }
    await lockResources(unitOfWork, [personId]);
    await changeEffectiveDates(
      unitOfWork,
      "people.calendarAssignment",
      personId,
      async () => {
        await unitOfWork
          .tables<Tables>()
          .insertInto("people.calendarAssignment")
          .values({
            orgId: unitOfWork.organizationId,
            personId,
            calendarId: holidayCalendarId,
            effectiveFrom,
          })
          .onConflict((conflict) =>
            conflict
              .columns(["orgId", "personId", "effectiveFrom"])
              .doUpdateSet({ calendarId: holidayCalendarId }),
          )
          .execute();
      },
    );
    return {
      result: { personId },
      audit: {
        targetIds: [personId, holidayCalendarId],
        changes: markChanged({ holidayCalendar: true, effectiveFrom }),
      },
    };
  },
);

const holidayCalendars = handleQuery(
  people.holidayCalendars,
  async ({ unitOfWork, actor }) => {
    requireEditor(actor, unitOfWork);
    const tables = unitOfWork.tables<Tables>();
    const orgId = unitOfWork.organizationId;
    const calendars = await tables
      .selectFrom("people.holidayCalendar")
      .select(["id", "name", "kind"])
      .where("orgId", "=", orgId)
      .orderBy("kind")
      .orderBy("name")
      .execute();
    const holidays = await tables
      .selectFrom("people.holiday")
      .select(["calendarId", "date", "name", "minutesOff"])
      .where("orgId", "=", orgId)
      .where("removedAt", "is", null)
      .orderBy("date")
      .execute();
    const byCalendar = Map.groupBy(holidays, ({ calendarId }) => calendarId);
    return {
      items: calendars.map(({ kind, ...calendar }) => ({
        ...calendar,
        kind: kind as "holidays",
        holidays: (byCalendar.get(calendar.id) ?? []).map(
          ({ date, name, minutesOff }) => ({ date, name, minutesOff }),
        ),
      })),
    };
  },
);

export const holidayCommands = [
  createHolidayCalendar,
  renameHolidayCalendar,
  setHoliday,
  removeHoliday,
  assignHolidayCalendar,
];
export const holidayQueries = [holidayCalendars];
