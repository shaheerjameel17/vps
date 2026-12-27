// The companies that projects are for (DOM-003 §2).
import { z } from "zod";
import {
  atLeast,
  changeSomething,
  defineCommand,
  defineQuery,
  page,
  pageFields,
  sortField,
} from "./define";
import {
  codeField,
  currencyField,
  nameField,
  newId,
  publicId,
  reference,
  timeZoneField,
  versionField,
} from "./fields";

export const clientStatuses = ["active", "archived"] as const;

const clientResult = z.strictObject({ clientId: z.uuid() });
const clientKeys = ["clients", "client"] as const;

export const createClient = defineCommand({
  name: "clients.createClient",
  summary: "Add a client",
  scope: "organization",
  access: "clients.manage",
  input: z.strictObject({
    clientId: newId("client"),
    name: nameField,
    code: codeField,
    /** What new projects for this client start with. */
    currency: currencyField,
    timeZone: timeZoneField,
  }),
  result: clientResult.extend({ publicId: z.string() }),
  errors: ["CODE_IN_USE"],
  invalidates: clientKeys,
  optimistic: false,
});

export const updateClient = defineCommand({
  name: "clients.updateClient",
  summary: "Change a client",
  scope: "organization",
  access: "clients.manage",
  input: z
    .strictObject({
      clientId: reference("client"),
      version: versionField,
      name: nameField.optional(),
      code: codeField.optional(),
      currency: currencyField.optional(),
      timeZone: timeZoneField.optional(),
    })
    .refine(atLeast(3), changeSomething),
  result: clientResult,
  errors: ["CODE_IN_USE", "VERSION_CONFLICT"],
  invalidates: [...clientKeys, "projects", "project"],
  optimistic: false,
});

export const archiveClient = defineCommand({
  name: "clients.archiveClient",
  summary: "Put a client away once all of its projects are closed",
  scope: "organization",
  access: "clients.manage",
  input: z.strictObject({ clientId: reference("client"), version: versionField }),
  result: clientResult,
  errors: ["CLIENT_HAS_OPEN_PROJECTS", "WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: clientKeys,
  optimistic: false,
});

export const restoreClient = defineCommand({
  name: "clients.restoreClient",
  summary: "Take a client out of the archive",
  scope: "organization",
  access: "clients.manage",
  input: z.strictObject({ clientId: reference("client"), version: versionField }),
  result: clientResult,
  errors: ["WRONG_STATUS", "VERSION_CONFLICT"],
  invalidates: clientKeys,
  optimistic: false,
});

const clientView = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  name: z.string(),
  code: z.string(),
  status: z.enum(clientStatuses),
  currency: z.string(),
  timeZone: z.string(),
  version: z.int(),
  /** Tentative and committed projects. */
  openProjects: z.int(),
});

export const clients = defineQuery({
  key: "clients",
  path: "/v1/clients",
  summary: "The clients",
  scope: "organization",
  access: "clients.manage",
  input: z.strictObject({
    ...pageFields,
    sort: sortField(["name", "code"]),
    status: z.enum(clientStatuses).optional(),
  }),
  result: page(clientView),
});

export const client = defineQuery({
  key: "client",
  path: "/v1/clients/{publicId}",
  summary: "One client, by the id in the URL",
  scope: "organization",
  access: "clients.manage",
  input: z.strictObject({ publicId: publicId("client") }),
  result: clientView,
});
