// Short ways to a client, a project, a person with time and an allocation.
import {
  clients,
  delivery,
  people,
  staffing,
  tenancy,
  type CommandDefinition,
} from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import type { z } from "zod";
import type { Visitor } from "./product";

type Input<Definition extends CommandDefinition> = z.input<Definition["input"]>;
export type Work = ReturnType<typeof startWork>;

export function startWork(visitor: Visitor) {
  let count = 0;
  const nextCode = (prefix: string) => {
    count += 1;
    return `${prefix}${count}`;
  };
  const client = async (values: Partial<Input<typeof clients.createClient>> = {}) => {
    const { result } = await visitor.command(clients.createClient, {
      clientId: newUuid(),
      name: "Example Client",
      code: nextCode("CL"),
      currency: "GBP",
      timeZone: "Europe/London",
      ...values,
    });
    return result;
  };
  /** A tentative client project for the first half of 2027, unless told otherwise. */
  const project = async (values: Partial<Input<typeof delivery.createProject>> = {}) => {
    const clientId =
      values.clientId === undefined ? (await client()).clientId : values.clientId;
    const { result } = await visitor.command(delivery.createProject, {
      projectId: newUuid(),
      code: nextCode("PR"),
      name: "Example Project",
      type: "client",
      status: "tentative",
      probability: 50,
      billingModel: "fixed_fee",
      startDate: "2027-01-01",
      endDate: "2027-06-30",
      ...values,
      clientId,
    });
    return result;
  };
  /** Somebody with a full week from the start of 2026. */
  const person = async (
    options: { minutes?: number[]; startDate?: string; timeZone?: string } = {},
  ) => {
    const personId = newUuid();
    const fullName = `Person ${personId.slice(-6)}`;
    await visitor.command(tenancy.createPerson, {
      personId,
      fullName,
      ...(options.startDate ? { startDate: options.startDate } : {}),
    });
    await visitor.command(people.createWorkingPattern, {
      workingPatternId: newUuid(),
      personId,
      effectiveFrom: "2026-01-01",
      timeZone: options.timeZone ?? "Europe/London",
      minutes: options.minutes ?? [480, 480, 480, 480, 480, 0, 0],
    });
    const { items } = await visitor.query(people.people, { limit: 500 });
    const row = items.find((item) => "id" in item && item.id === personId);
    return { personId, fullName, publicId: row && "id" in row ? row.publicId : "" };
  };
  const allocate = (
    projectId: string,
    personId: string,
    values: Partial<Input<typeof staffing.allocateResource>> = {},
  ) =>
    visitor.command(staffing.allocateResource, {
      allocationId: newUuid(),
      personId,
      projectId,
      startDate: "2027-02-01",
      endDate: "2027-02-05",
      mode: "percent",
      value: 5000,
      ...values,
    });
  const allocation = async (...input: Parameters<typeof allocate>) =>
    (await allocate(...input)).result.allocationId;
  const task = async (
    projectId: string,
    values: Partial<Input<typeof delivery.createTask>> = {},
  ) => {
    const { result } = await visitor.command(delivery.createTask, {
      taskId: newUuid(),
      projectId,
      title: "Example Task",
      ...values,
    });
    return result;
  };
  const role = async (name = nextCode("Role ")) => {
    const roleId = newUuid();
    await visitor.command(people.createRole, { roleId, name });
    return roleId;
  };
  return { client, project, person, allocate, allocation, task, role };
}
