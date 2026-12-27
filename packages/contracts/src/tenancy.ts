// Organizations, people and memberships (DOM-002 §5).
import { z } from "zod";
import { assignableRoles, assignableRoleSchema, capabilitySchema, roles } from "./access";
import { defineCommand, defineQuery, page, pageFields, sortField } from "./define";
import {
  currencyField,
  dateField,
  emailField,
  nameField,
  newId,
  publicId,
  reference,
  timeZoneField,
  weekStartField,
} from "./fields";
import { meRequest, switchOrganizationRequest } from "./requests";

export const employmentTypes = ["employee", "contractor"] as const;
export const membershipStatuses = ["active", "suspended", "removed"] as const;

const rolesField = z
  .array(assignableRoleSchema)
  .min(1)
  .max(assignableRoles.length)
  .refine((list) => new Set(list).size === list.length, "Name each role once.");

const organizationFields = {
  name: nameField,
  reportingTimezone: timeZoneField,
  reportingCurrency: currencyField,
  weekStart: weekStartField,
};

const personFields = {
  fullName: nameField,
  workEmail: emailField.nullable(),
  employmentType: z.enum(employmentTypes),
  startDate: dateField.nullable(),
};

const atLeastOne = (input: Record<string, unknown>) =>
  Object.entries(input).some(
    ([name, value]) => name !== "personId" && value !== undefined,
  );

const personOnly = z.strictObject({ personId: reference("person") });
const personResult = z.strictObject({ personId: z.uuid() });
const memberKeys = ["me", "members", "people", "person"] as const;

export const createOrganization = defineCommand({
  name: "tenancy.createOrganization",
  summary: "Create a company and become its Owner",
  scope: "user",
  access: "signed-in",
  input: z.strictObject({
    organizationId: newId("organization"),
    ...organizationFields,
    weekStart: weekStartField.default("monday"),
  }),
  result: z.strictObject({ organizationId: z.uuid() }),
  errors: [],
  invalidates: ["me"],
  optimistic: false,
});

export const switchOrganization = defineCommand({
  ...switchOrganizationRequest,
  summary: "Make another of the person's organizations the active one",
  access: "signed-in",
  input: z.strictObject({ organizationId: reference("organization") }),
  result: z.strictObject({ organizationId: z.uuid() }),
  errors: ["NOT_FOUND"],
  invalidates: ["me"],
  optimistic: false,
});

export const updateOrganization = defineCommand({
  name: "tenancy.updateOrganization",
  summary: "Change the organization's name and reporting settings",
  scope: "organization",
  access: "tenancy.members.manage",
  input: z
    .strictObject(organizationFields)
    .partial()
    .refine(atLeastOne, "Change at least one setting."),
  result: z.strictObject({ organizationId: z.uuid() }),
  errors: [],
  invalidates: ["me", "organization"],
  optimistic: false,
});

export const inviteMember = defineCommand({
  name: "tenancy.inviteMember",
  summary: "Invite a person by email, or send an open invitation again",
  scope: "organization",
  access: "tenancy.members.manage",
  input: z.strictObject({
    email: emailField,
    fullName: nameField,
    employmentType: z.enum(employmentTypes).default("employee"),
    roles: rolesField,
  }),
  result: personResult,
  errors: ["ALREADY_MEMBER"],
  invalidates: ["members", "people", "person"],
  optimistic: false,
});

export const acceptInvitation = defineCommand({
  name: "tenancy.acceptInvitation",
  summary: "Join the organization that sent an invitation",
  scope: "user",
  access: "signed-in",
  input: z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }),
  result: z.strictObject({ organizationId: z.uuid() }),
  errors: [
    "INVITATION_INVALID",
    "INVITATION_EMAIL_MISMATCH",
    "EMAIL_NOT_VERIFIED",
    "ALREADY_MEMBER",
  ],
  invalidates: ["me"],
  optimistic: false,
});

export const changeMemberRoles = defineCommand({
  name: "tenancy.changeMemberRoles",
  summary: "Replace a member's roles",
  scope: "organization",
  access: "tenancy.roles.assign",
  input: z.strictObject({
    personId: reference("person"),
    roles: rolesField,
    /** The version the change was based on. Left out, the change always applies. */
    version: z.int().positive().optional(),
  }),
  result: personResult,
  errors: ["LAST_OWNER", "VERSION_CONFLICT"],
  invalidates: memberKeys,
  optimistic: false,
});

export const suspendMember = defineCommand({
  name: "tenancy.suspendMember",
  summary: "Block a member's access for now",
  scope: "organization",
  access: "tenancy.members.manage",
  input: personOnly,
  result: personResult,
  errors: ["LAST_OWNER"],
  invalidates: memberKeys,
  optimistic: false,
});

export const removeMember = defineCommand({
  name: "tenancy.removeMember",
  summary: "End a member's access, or withdraw an open invitation",
  scope: "organization",
  access: "tenancy.members.manage",
  input: personOnly,
  result: personResult,
  errors: ["LAST_OWNER"],
  invalidates: memberKeys,
  optimistic: false,
});

export const transferOwnership = defineCommand({
  name: "tenancy.transferOwnership",
  summary: "Make another member the Owner and become an Admin",
  scope: "organization",
  access: "tenancy.roles.assign",
  input: personOnly,
  result: personResult,
  errors: [],
  invalidates: memberKeys,
  optimistic: false,
});

export const createPerson = defineCommand({
  name: "tenancy.createPerson",
  summary: "Add a person who does not sign in",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    personId: newId("person"),
    fullName: personFields.fullName,
    workEmail: personFields.workEmail.default(null),
    employmentType: personFields.employmentType.default("employee"),
    startDate: personFields.startDate.default(null),
  }),
  result: personResult,
  errors: ["WORK_EMAIL_IN_USE"],
  invalidates: ["people"],
  optimistic: false,
});

export const updatePerson = defineCommand({
  name: "tenancy.updatePerson",
  summary: "Change a person's details",
  scope: "organization",
  access: "people.profile.edit",
  input: z
    .strictObject({
      personId: reference("person"),
      ...z.object(personFields).partial().shape,
    })
    .refine(atLeastOne, "Change at least one field."),
  result: personResult,
  errors: ["WORK_EMAIL_IN_USE"],
  invalidates: ["me", "members", "people", "person"],
  optimistic: false,
});

export const deactivatePerson = defineCommand({
  name: "tenancy.deactivatePerson",
  summary: "Record a person's last day; access ends after it",
  scope: "organization",
  access: "tenancy.members.manage",
  input: z.strictObject({ personId: reference("person"), endDate: dateField }),
  result: personResult,
  errors: ["LAST_OWNER"],
  invalidates: memberKeys,
  optimistic: false,
});

const organizationSummary = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  roles: z.array(z.enum(roles)),
});

export const me = defineQuery({
  ...meRequest,
  summary:
    "The signed-in person, their organizations and what they may do in the active one",
  access: "signed-in",
  input: z.strictObject({}),
  result: z.strictObject({
    user: z.strictObject({
      id: z.uuid(),
      displayName: z.string(),
      email: z.string(),
      hasTwoFactor: z.boolean(),
    }),
    organizations: z.array(organizationSummary),
    active: z
      .strictObject({
        organizationId: z.uuid(),
        personId: z.uuid(),
        personPublicId: z.string(),
        membershipVersion: z.int(),
        roles: z.array(z.enum(roles)),
        capabilities: z.array(capabilitySchema),
      })
      .nullable(),
  }),
});

export const organization = defineQuery({
  key: "organization",
  path: "/v1/organization",
  summary: "The active organization",
  scope: "organization",
  access: "member",
  input: z.strictObject({}),
  result: z.strictObject({
    id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    reportingTimezone: z.string(),
    reportingCurrency: z.string(),
    weekStart: weekStartField,
  }),
});

export const members = defineQuery({
  key: "members",
  path: "/v1/members",
  summary: "Members and open invitations",
  scope: "organization",
  access: "tenancy.members.manage",
  input: z.strictObject({ ...pageFields, sort: sortField(["fullName"]) }),
  result: page(
    z.strictObject({
      personId: z.uuid(),
      publicId: z.string(),
      fullName: z.string(),
      email: z.string().nullable(),
      /** "invited" while an invitation is open (DOM-002 §2). */
      status: z.enum(["invited", "active", "suspended"]),
      roles: z.array(z.enum(roles)),
      version: z.int().nullable(),
      invitationExpiresAt: z.iso.datetime().nullable(),
    }),
  ),
});

const personView = z.strictObject({
  id: z.uuid(),
  publicId: z.string(),
  fullName: z.string(),
  workEmail: z.string().nullable(),
  employmentType: z.enum(employmentTypes),
  status: z.enum(["active", "inactive"]),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
});

export const people = defineQuery({
  key: "people",
  path: "/v1/people",
  summary: "The people directory",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({
    ...pageFields,
    sort: sortField(["fullName"]),
    status: z.enum(["active", "inactive"]).optional(),
  }),
  result: page(personView),
});

export const person = defineQuery({
  key: "person",
  path: "/v1/people/{publicId}",
  summary: "One person, by the id in the URL",
  scope: "organization",
  access: "people.profile.edit",
  input: z.strictObject({ publicId: publicId("person") }),
  result: personView,
});
