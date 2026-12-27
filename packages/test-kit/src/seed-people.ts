// Roles, working patterns, holidays and time off of the sample companies (DOM-006 §4).
import type { SeedOrganization, SeedPerson, TableRows } from "./seed";
import { recordOf } from "./seed-ids";

const roleNames = [
  "Designer",
  "Developer",
  "Project Manager",
  "QA Engineer",
  "Copywriter",
  "Strategist",
  "Analyst",
  "Producer",
];
const calendarNames = ["Head office holidays", "Remote holidays"];
/** Time off that waits for an answer, one entry for each of the first people with a login. */
const pendingCount = 12;

export const peopleRecords = (slug: string, people: readonly SeedPerson[]) => ({
  role: roleNames.map((name) => recordOf(`role ${slug} ${name}`)),
  workingPattern: people.map(({ id }) => recordOf(`working pattern ${id}`)),
  holidayCalendar: calendarNames.map((name) => recordOf(`calendar ${slug} ${name}`)),
  timeOff: people.slice(0, pendingCount).map(({ id }) => recordOf(`time off ${id}`)),
});

const fullWeek = [480, 480, 480, 480, 480, 0, 0];
const fourDays = [480, 480, 480, 480, 0, 0, 0];

export function peopleRows(organization: SeedOrganization): TableRows {
  const { id: org_id, slug, people, records, timeZone } = organization;
  const closures = recordOf(`calendar ${slug} closures`).id;
  const holiday = (calendar_id: string | undefined, date: string, name: string) => ({
    org_id,
    calendar_id,
    date,
    name,
  });
  const day = (value: number) => String(value).padStart(2, "0");
  return [
    [
      "people.role",
      roleNames.map((name, index) => ({ id: records.role[index]?.id, org_id, name })),
    ],
    [
      "people.resource_profile",
      people.map(({ id }, index) => ({
        id,
        org_id,
        primary_role_id: records.role[index % roleNames.length]?.id,
      })),
    ],
    [
      "people.working_pattern",
      people.map(({ id }, index) => ({
        id: records.workingPattern[index]?.id,
        org_id,
        person_id: id,
        effective_from: "2026-01-01",
        timezone: timeZone,
        // Every seventh person has Fridays off.
        minutes: index % 7 === 6 ? fourDays : fullWeek,
        version: 1,
      })),
    ],
    [
      "people.holiday_calendar",
      [
        ...calendarNames.map((name, index) => ({
          id: records.holidayCalendar[index]?.id,
          org_id,
          name,
          kind: "holidays",
        })),
        { id: closures, org_id, name: "Company closures", kind: "closures" },
      ],
    ],
    [
      "people.holiday",
      [
        ...records.holidayCalendar.flatMap(({ id }) => [
          holiday(id, "2026-12-25", "Christmas Day"),
          holiday(id, "2027-01-01", "New Year's Day"),
          holiday(id, "2027-03-26", "Good Friday"),
        ]),
        holiday(records.holidayCalendar[0]?.id, "2027-03-29", "Easter Monday"),
        holiday(closures, "2027-05-14", "Company day"),
      ],
    ],
    [
      "people.calendar_assignment",
      people.map(({ id }, index) => ({
        org_id,
        person_id: id,
        calendar_id: records.holidayCalendar[index % calendarNames.length]?.id,
        effective_from: "2026-01-01",
      })),
    ],
    [
      "people.time_off",
      people.flatMap(({ id }, index) => {
        const month = day((index % 6) + 1);
        const entry = { org_id, person_id: id, version: 1 };
        return [
          ...(index < pendingCount
            ? [
                {
                  ...entry,
                  id: records.timeOff[index]?.id,
                  start_date: `2027-${month}-15`,
                  end_date: `2027-${month}-17`,
                  status: "pending",
                },
              ]
            : []),
          ...(index % 3 === 0
            ? [
                {
                  ...entry,
                  id: recordOf(`approved time off ${id}`).id,
                  start_date: `2027-${month}-08`,
                  end_date: `2027-${month}-10`,
                  status: "approved",
                },
              ]
            : []),
        ];
      }),
    ],
  ];
}
