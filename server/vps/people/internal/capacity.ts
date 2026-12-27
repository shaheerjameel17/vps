// The only place that turns working patterns, holidays and time off into minutes per day
// (DOM-006 §4). Other modules ask here.
import { people } from "@vps/contracts";
import { can } from "@vps/server-platform/authz";
import { AppError, handleQuery, type UnitOfWork } from "@vps/server-platform/kernel";
import {
  capacityDays,
  capacitySeries,
  standardCalendar,
  type BusinessDate,
  type CapacityDay,
  type DailyMinutes,
  type Holiday,
  type TimeOffSpan,
  type WorkingPattern,
} from "@vps/domain";
import { sql } from "kysely";
import type { Tables } from "./tables";

/** Until organizations can set their own: eight hours, Monday to Friday (DOM-007 §3). */
const standardWeek = [480, 480, 480, 480, 480, 0, 0];

/** The days on which the whole organization is closed, as JSON. */
const closuresBetween = (
  unitOfWork: UnitOfWork,
  start: BusinessDate,
  end: BusinessDate,
) => sql<Holiday[]>`(
  select coalesce(json_agg(json_build_object(
      'date', holiday.date, 'minutesOff', holiday.minutes_off)), '[]')
  from people.holiday_calendar as calendar
  join people.holiday as holiday on holiday.org_id = calendar.org_id
    and holiday.calendar_id = calendar.id
    and holiday.removed_at is null
    and holiday.date between ${start} and ${end}
  where calendar.org_id = ${unitOfWork.organizationId} and calendar.kind = 'closures')`;

/** The capacity of several people over one window. An unknown person is left out. */
export async function capacityOf(
  unitOfWork: UnitOfWork,
  personIds: readonly string[],
  start: BusinessDate,
  end: BusinessDate,
): Promise<Map<string, CapacityDay[]>> {
  if (personIds.length === 0) return new Map();
  const { rows } = await sql<{
    id: string;
    startDate: string | null;
    endDate: string | null;
    patterns: WorkingPattern[];
    closures: Holiday[];
    holidays: Holiday[];
    timeOff: TimeOffSpan[];
  }>`
    with closed as materialized (
      select ${closuresBetween(unitOfWork, start, end)} as closures
    )
    select person.id, person.start_date, person.end_date, closed.closures,
      (select coalesce(json_agg(json_build_object(
          'effectiveFrom', effective_from, 'minutes', minutes)), '[]')
        from people.working_pattern
        where org_id = person.org_id and person_id = person.id
          and effective_from <= ${end} and (effective_to is null or effective_to > ${start})
      ) as patterns,
      (select coalesce(json_agg(json_build_object(
          'date', holiday.date, 'minutesOff', holiday.minutes_off)), '[]')
        from people.calendar_assignment as assignment
        join people.holiday as holiday on holiday.org_id = assignment.org_id
          and holiday.calendar_id = assignment.calendar_id
          and holiday.removed_at is null
          and holiday.date between ${start} and ${end}
          and holiday.date >= assignment.effective_from
          and (assignment.effective_to is null or holiday.date < assignment.effective_to)
        where assignment.org_id = person.org_id and assignment.person_id = person.id
      ) as holidays,
      (select coalesce(json_agg(json_build_object(
          'startDate', start_date, 'endDate', end_date,
          'minutesPerDay', minutes_per_day, 'status', status)), '[]')
        from people.time_off
        where org_id = person.org_id and person_id = person.id and status <> 'cancelled'
          and start_date <= ${end} and end_date >= ${start}
      ) as time_off
    from tenancy.person_directory as person cross join closed
    where person.org_id = ${unitOfWork.organizationId}
      and person.id = any(${personIds}::uuid[])`.execute(unitOfWork.tables<Tables>());
  return new Map(
    rows.map(({ id, closures, holidays, ...calendar }) => [
      id,
      capacityDays({ ...calendar, holidays: [...holidays, ...closures] }, start, end),
    ]),
  );
}

/** What one full place gives on each day, against which needs are measured (DOM-007 §3). */
export async function standardCapacity(
  unitOfWork: UnitOfWork,
  start: BusinessDate,
  end: BusinessDate,
): Promise<DailyMinutes> {
  const { rows } = await sql<{ closures: Holiday[] }>`
    select ${closuresBetween(unitOfWork, start, end)} as closures`.execute(
    unitOfWork.tables<Tables>(),
  );
  const closures = rows[0]?.closures ?? [];
  return capacitySeries(
    standardCalendar({ minutes: standardWeek, closures }),
    start,
    end,
  );
}

const capacity = handleQuery(
  people.capacity,
  async ({ unitOfWork, actor }, { publicId, startDate, endDate }) => {
    const organizationId = unitOfWork.organizationId;
    const person = await unitOfWork
      .tables<Tables>()
      .selectFrom("tenancy.personDirectory")
      .select("id")
      .where("orgId", "=", organizationId)
      .where("publicId", "=", publicId)
      .executeTakeFirst();
    if (
      !person ||
      !can(actor, "staffing.view", { organizationId, personId: person.id })
    ) {
      throw new AppError("NOT_FOUND");
    }
    const days = await capacityOf(unitOfWork, [person.id], startDate, endDate);
    return { days: days.get(person.id) ?? [] };
  },
);

export const capacityQueries = [capacity];
