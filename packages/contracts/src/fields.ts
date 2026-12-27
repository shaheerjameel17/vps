import { z } from "zod";

/** The kinds of record a request can point at by id. */
export type ObjectType =
  | "organization"
  | "person"
  | "role"
  | "workingPattern"
  | "holidayCalendar"
  | "timeOff"
  | "client"
  | "project"
  | "staffingDemand"
  | "allocation"
  | "task";

/**
 * What an id field means. The isolation suite reads this to try another organization's ids on
 * every endpoint (DOM-009 §6, A1 and A5), so an id is always declared with one of the
 * helpers below. A test refuses a plain UUID field.
 */
export const idFields = z.registry<{
  object: ObjectType;
  use: "reference" | "new" | "public" | "key";
}>();

/** The id of a record that exists already. */
export function reference(object: ObjectType) {
  return z.uuid().register(idFields, { object, use: "reference" });
}

/** An id that the client makes for a record it creates (UUIDv7, ARC-002 §6). */
export function newId(object: ObjectType) {
  return z.uuidv7().register(idFields, { object, use: "new" });
}

/** The opaque id used in URLs (ADR-011 §3): 17 letters and digits, 101 random bits. */
export function publicId(object: ObjectType) {
  return z
    .string()
    .regex(/^[A-Za-z0-9]{17}$/)
    .register(idFields, { object, use: "public" });
}

/** What people call a task, such as ACME-WEB-42. Only its own organization knows it. */
export const taskKey = z
  .string()
  .trim()
  .toUpperCase()
  .max(30)
  .regex(/^[A-Z][A-Z0-9-]*-\d+$/)
  .register(idFields, { object: "task", use: "key" });

export const nameField = z.string().trim().min(1).max(120);
/**
 * The short code of a client or project. Records are called "{code}-{number}" or
 * "{code}-D{number}" (PRD-008 §7), so a code never ends like that itself.
 */
export const codeField = z
  .string()
  .trim()
  .toUpperCase()
  .max(16)
  .regex(
    /^(?!.*-D?\d+$)[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/,
    "Use letters, digits and dashes, starting with a letter, such as ACME-WEB.",
  );
export const emailField = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const dateField = z.iso.date();
/** The record that an edit was based on (DOM-010 §5). An older one is a VERSION_CONFLICT. */
export const versionField = z.int().positive();
/** Durations are whole minutes; a day has 1,440 (DOM-006 §2). */
export const dayMinutesField = z.int().min(0).max(1440);
export const reasonField = z.string().trim().min(1).max(500);
export const currencyField = z.string().regex(/^[A-Z]{3}$/, "Use a three-letter code.");

const timeZones = new Set(["UTC", ...Intl.supportedValuesOf("timeZone")]);
export const timeZoneField = z
  .string()
  .refine((zone) => timeZones.has(zone), "Choose a time zone from the list.");

export const weekDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export const weekStartField = z.enum(weekDays);
