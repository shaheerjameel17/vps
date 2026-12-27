// One round of every command, in an order in which each is allowed.
import { clients, delivery, people, staffing, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import type { SeedOrganization } from "@vps/test-kit";
import type { Product, Visitor } from "./product";

const monday = "2027-03-01";
const friday = "2027-04-30";
const reason = "A measurement.";

/** Sends each command under its own name. */
const measured = (visitor: Visitor): Visitor["command"] =>
  async function run(definition, input) {
    visitor.label = definition.name;
    const answer = await visitor.command(definition, input);
    visitor.label = null;
    return answer;
  };

/** The commands on work: everything is new in each round, inside a company of tier S. */
export async function workRound(
  owner: Visitor,
  { people: colleagues }: SeedOrganization,
  round: number,
): Promise<void> {
  const run = measured(owner);
  const [self] = colleagues;
  const booked = colleagues[8 + (round % (colleagues.length - 8))];
  if (!self || !booked) throw new Error("The sample company is too small.");

  const roleId = newUuid();
  await run(people.createRole, { roleId, name: `Role ${round}` });
  await run(people.renameRole, { roleId, name: `Other role ${round}` });
  const personId = newUuid();
  await run(tenancy.createPerson, { personId, fullName: `Person ${round}` });
  await run(tenancy.updatePerson, { personId, fullName: `Other person ${round}` });
  await run(people.setPrimaryRole, { personId, roleId });
  const workingPatternId = newUuid();
  const minutes = [480, 480, 480, 480, 480, 0, 0];
  await run(people.createWorkingPattern, {
    workingPatternId,
    personId,
    effectiveFrom: "2026-01-01",
    timeZone: "Europe/London",
    minutes,
  });
  await run(people.changeWorkingPattern, {
    workingPatternId,
    version: 1,
    minutes: [420, ...minutes.slice(1)],
  });
  const holidayCalendarId = newUuid();
  const holiday = { holidayCalendarId, date: "2027-03-29" };
  await run(people.createHolidayCalendar, {
    holidayCalendarId,
    name: `Calendar ${round}`,
  });
  await run(people.renameHolidayCalendar, {
    holidayCalendarId,
    name: `Other calendar ${round}`,
  });
  await run(people.setHoliday, { ...holiday, name: "Holiday" });
  await run(people.assignHolidayCalendar, {
    personId,
    holidayCalendarId,
    effectiveFrom: "2026-01-01",
  });
  const timeOffId = newUuid();
  await run(people.requestTimeOff, {
    timeOffId,
    startDate: "2027-05-03",
    endDate: "2027-05-07",
  });
  await run(people.approveTimeOff, { timeOffId, version: 1 });
  await run(people.cancelTimeOff, { timeOffId, version: 2 });

  const clientId = newUuid();
  const letters = String.fromCharCode(65 + (round % 26), 65 + Math.floor(round / 26));
  await run(clients.createClient, {
    clientId,
    name: `Client ${round}`,
    code: `Z${letters}`,
    currency: "GBP",
    timeZone: "Europe/London",
  });
  await run(clients.updateClient, { clientId, version: 1, name: `Company ${round}` });
  const projectId = newUuid();
  await run(delivery.createProject, {
    projectId,
    code: `ZP${letters}`,
    name: `Project ${round}`,
    type: "client",
    clientId,
    status: "tentative",
    probability: 50,
    billingModel: "fixed_fee",
    startDate: monday,
    endDate: friday,
  });
  await run(delivery.updateProject, { projectId, version: 1, name: `Work ${round}` });
  await run(delivery.addProjectMember, { projectId, personId });
  await run(delivery.removeProjectMember, { projectId, personId });

  const effort = {
    startDate: monday,
    endDate: friday,
    mode: "percent",
    value: 5000,
  } as const;
  const staffingDemandId = newUuid();
  await run(staffing.createStaffingDemand, {
    staffingDemandId,
    projectId,
    roleId,
    ...effort,
  });
  await run(staffing.updateStaffingDemand, {
    staffingDemandId,
    version: 1,
    notes: "Changed.",
  });
  // Somebody who has work already, for two months: the load of those days is computed again.
  const allocationId = newUuid();
  const allocation = {
    allocationId,
    personId: booked.id,
    projectId,
    staffingDemandId,
    ...effort,
    overallocationAck: { reason },
  };
  await run(staffing.allocateResource, allocation);
  await run(staffing.changeAllocation, {
    allocationId,
    version: 1,
    effort: { ...effort, value: 6000 },
    overallocationAck: { reason },
  });
  await run(staffing.endAllocation, { allocationId, version: 2, lastDay: "2027-04-16" });
  await run(staffing.deleteAllocation, { allocationId, version: 3 });
  await run(staffing.cancelStaffingDemand, { staffingDemandId, version: 2 });
  // The project has an allocation and a task when it moves through its statuses.
  owner.label = null;
  await owner.command(staffing.allocateResource, {
    ...allocation,
    allocationId: newUuid(),
    staffingDemandId: null,
  });
  await run(delivery.confirmProject, { projectId, version: 2 });
  await run(delivery.startProject, { projectId, version: 3 });
  const taskId = newUuid();
  await run(delivery.createTask, { taskId, projectId, title: `Task ${round}` });
  await run(delivery.updateTask, { taskId, version: 1, title: `Other task ${round}` });
  await run(delivery.assignTask, { taskId, version: 2, assigneeId: self.id });
  await run(delivery.changeTaskStatus, { taskId, version: 3, status: "done" });
  await run(delivery.deleteTask, { taskId, version: 4 });
  await run(delivery.restoreTask, { taskId, version: 5 });
  await run(delivery.holdProject, { projectId, version: 4, reason });
  await run(delivery.resumeProject, { projectId, version: 5 });
  await run(delivery.completeProject, { projectId, version: 6 });
  await run(delivery.reopenProject, { projectId, version: 7, reason });
  await run(delivery.cancelProject, { projectId, version: 8, reason });
  await run(clients.archiveClient, { clientId, version: 2 });
  await run(clients.restoreClient, { clientId, version: 3 });
  await run(people.removeHoliday, holiday);
  await run(tenancy.deactivatePerson, { personId, endDate: "2027-12-31" });
}

/** The commands on the company and its members. Each round makes a login, which is slow. */
export async function memberRound(
  product: Product,
  owner: Visitor,
  organization: SeedOrganization,
  round: number,
): Promise<void> {
  const run = measured(owner);
  await run(tenancy.updateOrganization, { name: organization.name });
  await run(tenancy.switchOrganization, { organizationId: organization.id });
  const email = `newcomer.${round}@example.com`;
  const newcomer = await product.newcomer(email);
  const theirs = measured(newcomer);
  const organizationId = newUuid();
  await theirs(tenancy.createOrganization, {
    organizationId,
    name: `Company ${round}`,
    reportingTimezone: "Europe/London",
    reportingCurrency: "GBP",
  });
  const { result } = await run(tenancy.inviteMember, {
    email,
    fullName: "New Person",
    roles: ["member"],
  });
  const { personId } = result;
  await theirs(tenancy.acceptInvitation, { token: product.mailbox.token(email) });
  newcomer.organizationId = organization.id;
  await run(tenancy.changeMemberRoles, { personId, roles: ["admin"] });
  // The ownership goes to the newcomer and comes back.
  const [self] = organization.people;
  if (!self) throw new Error("The sample company is empty.");
  await run(tenancy.transferOwnership, { personId });
  await newcomer.command(tenancy.transferOwnership, { personId: self.id });
  await run(tenancy.suspendMember, { personId });
  await run(tenancy.reactivateMember, { personId });
  await run(tenancy.removeMember, { personId });
}
