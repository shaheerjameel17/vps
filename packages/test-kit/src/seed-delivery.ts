// Clients, projects, staffing needs and allocations of the sample companies (DOM-003, DOM-007).
import type { SeedOrganization, SeedPerson, SeedRecords, TableRows } from "./seed";
import { recordOf } from "./seed-ids";

const clientNames =
  "Acorn Books,Bluebird Travel,Cedar Health,Dovetail Homes,Elm Street Foods,Foxglove Energy,Granite Bank,Heron Museums".split(
    ",",
  );
const works = [
  ["Website", "WEB"],
  ["Mobile app", "APP"],
  ["Brand refresh", "BRAND"],
  ["Customer portal", "PORTAL"],
  ["Data platform", "DATA"],
  ["Campaign", "CAMP"],
] as const;
/** The third is tentative, the one that the isolation suite works with. */
const statuses = [
  "active",
  "confirmed",
  "tentative",
  "active",
  "on_hold",
  "active",
  "completed",
  "tentative",
  "active",
  "cancelled",
] as const;
const billingModels = ["fixed_fee", "time_and_materials", "retainer"] as const;
const isClosed = (index: number) =>
  ["completed", "cancelled"].includes(statuses[index % statuses.length] ?? "");

/** Two more for each person, besides the one that has the project's own number. */
const extraKeys = ["second", "third"] as const;

export const deliveryRecords = (
  slug: string,
  people: readonly SeedPerson[],
  projectCount: number,
) => {
  const list = (kind: string, count: number) =>
    Array.from({ length: count }, (_, index) => recordOf(`${kind} ${slug} ${index}`));
  return {
    client: list("client", Math.max(clientNames.length, Math.ceil(projectCount / 5))),
    project: list("project", projectCount),
    // The need and the allocation of each project have its place in their lists, so that a
    // test that takes the same place in all of them gets records that belong together.
    staffingDemand: list("need", projectCount),
    allocation: list("allocation", Math.min(projectCount, people.length)),
  };
};

const at = <Item>(list: readonly Item[], index: number): Item => {
  const item = list[index % list.length];
  if (item === undefined) throw new Error("The sample data has an empty list.");
  return item;
};
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

export function deliveryRows(organization: SeedOrganization): TableRows {
  const { id: org_id, people, records, timeZone, currency } = organization;
  const { client, project, staffingDemand, allocation, role } = records;
  const workspace_id = organization.workspaceId;
  // The last client is put away and has no project.
  const activeClients = client.slice(0, -1);
  const nameOf = (index: number) => {
    const round = Math.floor(index / clientNames.length);
    return `${at(clientNames, index)}${round > 0 ? ` ${round + 1}` : ""}`;
  };
  const clientCode = (index: number) =>
    `${at(clientNames, index).slice(0, 3).toUpperCase()}${
      index >= clientNames.length ? Math.floor(index / clientNames.length) + 1 : ""
    }`;
  const members = new Map<string, { project_id: string; person_id: string }>();
  const allocations = bookings(records, people).map((booking) => {
    const { project_id, resource_id } = booking;
    members.set(`${project_id} ${resource_id}`, { project_id, person_id: resource_id });
    return { org_id, version: 1, is_billable: true, ...booking };
  });
  return [
    [
      "clients.client",
      client.map(({ id, publicId }, index) => ({
        id,
        org_id,
        workspace_id,
        public_id: publicId,
        name: nameOf(index),
        code: clientCode(index),
        status: index === client.length - 1 ? "archived" : "active",
        default_currency: currency,
        timezone: timeZone,
        version: 1,
      })),
    ],
    [
      "delivery.project",
      project.map(({ id, publicId }, index) => {
        const status = at(statuses, index);
        const isInternal = index % 10 === 5;
        const [work, short] = at(works, index);
        const place = index % activeClients.length;
        return {
          id,
          org_id,
          workspace_id,
          public_id: publicId,
          code: isInternal
            ? `INT-${short}${index + 1}`
            : `${clientCode(place)}-${short}${index + 1}`,
          name: isInternal
            ? `Internal ${work.toLowerCase()}`
            : `${nameOf(place)} ${work.toLowerCase()}`,
          type: isInternal ? "internal" : "client",
          client_id: isInternal ? null : at(activeClients, index).id,
          status,
          probability: status === "tentative" ? 40 + (index % 4) * 10 : 100,
          billing_model: isInternal ? "non_billable" : at(billingModels, index),
          start_date: addDays("2026-10-05", (index % 6) * 7),
          end_date: addDays("2027-04-30", (index % 6) * 14),
          scheduling_timezone: timeZone,
          project_manager_id: at(people, index % 2).id,
          currency,
          contracting_entity_id: organization.legalEntityId,
          default_billable: !isInternal,
          version: 1,
        };
      }),
    ],
    ["staffing.settings", [{ org_id, overallocation_policy: "require_acknowledgement" }]],
    [
      "staffing.staffing_demand",
      staffingDemand.map(({ id }, index) => ({
        id,
        org_id,
        project_id: at(project, index).id,
        role_id: at(role, index).id,
        start_date: "2027-01-04",
        end_date: "2027-02-26",
        mode: "percent",
        value: index % 3 === 0 ? 10_000 : 5000,
        priority: "medium",
        notes: "",
        status: "open",
        source: "manual",
        version: 1,
      })),
    ],
    ["staffing.allocation", allocations],
    ["delivery.project_member", [...members.values()].map((row) => ({ org_id, ...row }))],
  ];

  function bookings(all: SeedRecords, everybody: readonly SeedPerson[]) {
    const open = project.flatMap((_, index) => (isClosed(index) ? [] : [index]));
    const booking = (id: string, person: number, place: number, value: number) => ({
      id,
      resource_id: at(everybody, person).id,
      project_id: at(project, place).id,
      demand_id: null as string | null,
      role_id: at(all.role, person).id,
      // Work on a closed project is over.
      start_date: isClosed(place)
        ? "2026-10-05"
        : addDays("2027-01-04", (person % 4) * 7),
      end_date: isClosed(place) ? "2026-11-27" : addDays("2027-03-26", (person % 5) * 7),
      mode: "percent",
      value,
    });
    return [
      ...allocation.map(({ id }, index) => ({
        ...booking(id, index, index, 4000),
        demand_id: at(staffingDemand, index).id,
      })),
      // Never more than a full day together.
      ...everybody.flatMap(({ id: personId }, person) =>
        extraKeys.map((key, round) =>
          booking(
            recordOf(`allocation ${personId} ${key}`).id,
            person,
            at(open, person * 3 + round * 5 + 1),
            3000,
          ),
        ),
      ),
    ];
  }
}
