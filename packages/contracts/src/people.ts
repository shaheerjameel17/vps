// When people can work, and what a colleague may know of them (DOM-006 §4, DOM-009 §4).
import { z } from "zod";
import {
  defineCommand,
  defineQuery,
  isWindow,
  page,
  pageFields,
  sortField,
  windowFields,
  windowMessage,
} from "./define";
import {
  dateField,
  dayMinutesField,
  nameField,
  newId,
  publicId,
  reference,
  timeZoneField,
  versionField,
} from "./fields";
import { employmentTypes } from "./tenancy";

export const timeOffStatuses = ["pending", "approved", "cancelled"] as const;

/** Monday to Sunday. */
const weekMinutesField = z.array(dayMinutesField).length(7);
/** `null` takes the whole day. */
const minutesOffField = z.int().min(1).max(1440).nullable();

const atLeast = (count: number) => (input: Record<string, unknown>) =>
  Object.values(input).filter((value) => value !== undefined).length >= count;
const changeSomething = "Change at least one field.";

const personKeys = ["people", "person", "capacity"] as const;
const personResult = z.strictObject({ personId: z.uuid() });

export const createRole = defineCommand({
  name: "people.createRole",
  summary: "Add a role that people have and projects ask for",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({ roleId: newId("role"), name: nameField }),
  result: z.strictObject({ roleId: z.uuid() }),
  errors: ["NAME_IN_USE"],
  invalidates: ["roles"],
  optimistic: false,
});

export const renameRole = defineCommand({
  name: "people.renameRole",
  summary: "Rename a role",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({ roleId: reference("role"), name: nameField }),
  result: z.strictObject({ roleId: z.uuid() }),
  errors: ["NAME_IN_USE"],
  invalidates: ["roles", "people", "person"],
  optimistic: false,
});

export const setPrimaryRole = defineCommand({
  name: "people.setPrimaryRole",
  summary: "Say which role a person mainly has",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    personId: reference("person"),
    roleId: reference("role").nullable(),
  }),
  result: personResult,
  errors: [],
  invalidates: ["people", "person"],
  optimistic: false,
});

export const createWorkingPattern = defineCommand({
  name: "people.createWorkingPattern",
  summary: "Set the minutes a person works on each weekday, from a date on",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    workingPatternId: newId("workingPattern"),
    personId: reference("person"),
    effectiveFrom: dateField,
    timeZone: timeZoneField,
    minutes: weekMinutesField,
  }),
  result: z.strictObject({ workingPatternId: z.uuid() }),
  errors: ["EFFECTIVE_DATE_IN_USE"],
  invalidates: personKeys,
  optimistic: false,
});

export const changeWorkingPattern = defineCommand({
  name: "people.changeWorkingPattern",
  summary: "Correct a working pattern",
  scope: "organization",
  access: "people.profile.edit",
  input: z
    .strictObject({
      workingPatternId: reference("workingPattern"),
      version: versionField,
      effectiveFrom: dateField.optional(),
      timeZone: timeZoneField.optional(),
      minutes: weekMinutesField.optional(),
    })
    .refine(atLeast(3), changeSomething),
  result: z.strictObject({ workingPatternId: z.uuid() }),
  errors: ["EFFECTIVE_DATE_IN_USE", "VERSION_CONFLICT"],
  invalidates: personKeys,
  optimistic: false,
});

export const holidayCalendarKinds = ["holidays", "closures"] as const;

export const createHolidayCalendar = defineCommand({
  name: "people.createHolidayCalendar",
  summary: "Add a holiday calendar, or the one with the company's own closures",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    holidayCalendarId: newId("holidayCalendar"),
    name: nameField,
    /** People are given a calendar of holidays. The closures apply to everybody. */
    kind: z.enum(holidayCalendarKinds).default("holidays"),
  }),
  result: z.strictObject({ holidayCalendarId: z.uuid() }),
  errors: ["NAME_IN_USE"],
  invalidates: ["holidayCalendars"],
  optimistic: false,
});

export const renameHolidayCalendar = defineCommand({
  name: "people.renameHolidayCalendar",
  summary: "Rename a holiday calendar",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    holidayCalendarId: reference("holidayCalendar"),
    name: nameField,
  }),
  result: z.strictObject({ holidayCalendarId: z.uuid() }),
  errors: ["NAME_IN_USE"],
  invalidates: ["holidayCalendars", "person"],
  optimistic: false,
});

const calendarKeys = ["holidayCalendars", ...personKeys] as const;

export const setHoliday = defineCommand({
  name: "people.setHoliday",
  summary: "Add a date to a holiday calendar, or change it",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    holidayCalendarId: reference("holidayCalendar"),
    date: dateField,
    name: nameField,
    minutesOff: minutesOffField.default(null),
  }),
  result: z.strictObject({ holidayCalendarId: z.uuid() }),
  errors: [],
  invalidates: calendarKeys,
  optimistic: false,
});

export const removeHoliday = defineCommand({
  name: "people.removeHoliday",
  summary: "Take a date out of a holiday calendar",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    holidayCalendarId: reference("holidayCalendar"),
    date: dateField,
  }),
  result: z.strictObject({ holidayCalendarId: z.uuid() }),
  errors: [],
  invalidates: calendarKeys,
  optimistic: false,
});

export const assignHolidayCalendar = defineCommand({
  name: "people.assignHolidayCalendar",
  summary: "Give a person a holiday calendar, from a date on",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    personId: reference("person"),
    holidayCalendarId: reference("holidayCalendar"),
    effectiveFrom: dateField,
  }),
  result: personResult,
  errors: [],
  invalidates: personKeys,
  optimistic: false,
});

const timeOffResult = z.strictObject({ timeOffId: z.uuid() });

export const requestTimeOff = defineCommand({
  name: "people.requestTimeOff",
  summary: "Ask for time off for oneself",
  scope: "organization",
  access: "people.timeoff.request",
  input: z
    .strictObject({
      timeOffId: newId("timeOff"),
      ...windowFields,
      minutesPerDay: minutesOffField.default(null),
    })
    .refine(isWindow, windowMessage),
  result: timeOffResult,
  errors: [],
  invalidates: personKeys,
  optimistic: false,
});

export const approveTimeOff = defineCommand({
  name: "people.approveTimeOff",
  summary: "Approve time off, which takes the capacity away",
  scope: "organization",
  access: "people.timeoff.approve",
  input: z.strictObject({ timeOffId: reference("timeOff"), version: versionField }),
  result: timeOffResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: personKeys,
  optimistic: false,
});

export const cancelTimeOff = defineCommand({
  name: "people.cancelTimeOff",
  summary: "Withdraw one's own time off, or decline or withdraw somebody else's",
  scope: "organization",
  access: "people.timeoff.request",
  input: z.strictObject({ timeOffId: reference("timeOff"), version: versionField }),
  result: timeOffResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: personKeys,
  optimistic: false,
});

const roleName = z.strictObject({ id: z.uuid(), name: z.string() });

/** What a person's own record holds, for whoever may see all of it. */
const personView = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  fullName: z.string(),
  workEmail: z.string().nullable(),
  employmentType: z.enum(employmentTypes),
  status: z.enum(["active", "inactive"]),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  primaryRole: roleName.nullable(),
});

/** What everybody sees of an active colleague: these two fields, and no trace of others. */
const colleagueView = z.strictObject({
  fullName: z.string(),
  workEmail: z.string().nullable(),
});

export const people = defineQuery({
  key: "people",
  path: "/v1/people",
  summary: "The people directory",
  scope: "organization",
  access: "people.directory.view",
  input: z.strictObject({
    ...pageFields,
    sort: sortField(["fullName"]),
    status: z.enum(["active", "inactive"]).optional(),
    roleId: reference("role").optional(),
  }),
  result: page(
    z.union([
      personView.extend({
        /** The working pattern of today, Monday to Sunday. */
        pattern: z.array(z.int()).nullable(),
        /** Net capacity of the organization's current week. */
        weekCapacity: z.int(),
        /** Time off of today or later: what is approved, and what waits for an answer. */
        nextTimeOff: z
          .strictObject({ startDate: z.string(), endDate: z.string() })
          .nullable(),
        pendingTimeOff: z.int(),
      }),
      colleagueView,
    ]),
  ),
});

export const person = defineQuery({
  key: "person",
  path: "/v1/people/{publicId}",
  summary: "One person, by the id in the URL",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({ publicId: publicId("person") }),
  result: personView.extend({
    /** Today where the person works (DOM-006 §3). */
    today: z.string(),
    workingPatterns: z.array(
      z.strictObject({
        id: z.uuid(),
        effectiveFrom: z.string(),
        timeZone: z.string(),
        minutes: z.array(z.int()),
        version: z.int(),
      }),
    ),
    holidayCalendars: z.array(
      z.strictObject({ id: z.uuid(), name: z.string(), effectiveFrom: z.string() }),
    ),
    /** Newest first, the last 100. */
    timeOff: z.array(
      z.strictObject({
        id: z.uuid(),
        startDate: z.string(),
        endDate: z.string(),
        minutesPerDay: z.int().nullable(),
        status: z.enum(timeOffStatuses),
        version: z.int(),
      }),
    ),
  }),
});

export const capacity = defineQuery({
  key: "capacity",
  path: "/v1/people/{publicId}/capacity",
  summary: "What a person can work on each day, and what takes the rest away",
  scope: "organization",
  access: "staffing.view",
  input: z
    .strictObject({ publicId: publicId("person"), ...windowFields })
    .refine(isWindow, windowMessage),
  result: z.strictObject({
    days: z.array(
      z.strictObject({
        date: z.string(),
        pattern: z.int(),
        holiday: z.int(),
        leave: z.int(),
        capacity: z.int(),
        /** A risk: what would go if pending time off were approved. */
        pendingLeave: z.int(),
      }),
    ),
  }),
});

export const roles = defineQuery({
  key: "roles",
  path: "/v1/roles",
  summary: "The roles people have and projects ask for",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({}),
  result: z.strictObject({ items: z.array(roleName) }),
});

export const holidayCalendars = defineQuery({
  key: "holidayCalendars",
  path: "/v1/holiday-calendars",
  summary: "The holiday calendars and the company's closures, with their dates",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({}),
  result: z.strictObject({
    items: z.array(
      z.strictObject({
        id: z.uuid(),
        name: z.string(),
        kind: z.enum(holidayCalendarKinds),
        holidays: z.array(
          z.strictObject({
            date: z.string(),
            name: z.string(),
            minutesOff: z.int().nullable(),
          }),
        ),
      }),
    ),
  }),
});
