// PAC-9: needs, allocations and the overbooking rule, through the API and the database.
// Person P works Monday, Tuesday and Thursday: 1,440 minutes in the week of 2 November 2026
// (DOM-007 §11).
import { delivery, people, staffing, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";
import { startWork, type Work } from "./support/work";

const week = { startDate: "2026-11-02", endDate: "2026-11-08" };
const percent = (value: number) => ({ ...week, mode: "percent" as const, value });
const perDay = (value: number) => ({ ...week, mode: "minutes_per_day" as const, value });
const total = (value: number) => ({ ...week, mode: "total_minutes" as const, value });

let product: Product;
let owner: Visitor;
let work: Work;
beforeAll(async () => {
  product = await startProduct({ isCrowded: true });
  owner = await product.owner("owner@example.com");
  work = startWork(owner);
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

const personP = () => work.person({ minutes: [480, 480, 0, 480, 0, 0, 0] });
const committed = async (name = "Committed") =>
  (await work.project({ name, status: "confirmed" })).projectId;
const tentative = (probability: number) =>
  work.project({ name: "Tentative", probability });
const plannerRow = async (personId: string, visitor = owner) => {
  const page = await visitor.query(staffing.planner, {
    startDate: week.startDate,
    weeks: 1,
    limit: 500,
  });
  const row = page.items.find(({ person }) => person.id === personId);
  if (!row) throw new Error("The planner does not show this person.");
  return row;
};
const days = (dates: string[], excess: number, capacity = 480) =>
  dates.map((date) => ({ date, capacity, committed: capacity + excess, excess }));
const setPolicy = (policy: string) =>
  product.database.query(
    "admin",
    `insert into staffing.settings (org_id, overallocation_policy)
     select id, $1 from tenancy.organization
     on conflict (org_id) do update set overallocation_policy = $1`,
    [policy],
  );

describe("DOM-007 §11 scenarios", () => {
  it("DOM-007-S1 two halves of a person fill the week without a conflict", async () => {
    const { personId } = await personP();
    for (const name of ["First", "Second"]) {
      const { warnings } = await work.allocate(
        await committed(name),
        personId,
        percent(5000),
      );
      expect(warnings).toEqual([]);
    }
    const row = await plannerRow(personId);
    expect(row.weeks).toEqual([
      {
        capacity: 1440,
        committed: 1440,
        tentative: 0,
        availability: 0,
        overDays: [],
        isAcknowledged: false,
      },
    ]);
  });

  it("DOM-007-S2 a third allocation is refused until somebody accepts it", async () => {
    const { personId, publicId } = await personP();
    await work.allocate(await committed(), personId, percent(5000));
    await work.allocate(await committed(), personId, percent(5000));
    const third = await committed();
    const refused = await refuses(
      work.allocate(third, personId, perDay(240)),
      "OVERALLOCATION",
      {
        policy: "require_acknowledgement",
        days: days(["2026-11-02", "2026-11-03", "2026-11-05"], 240),
      },
    );
    expect(refused.status).toBe(422);
    expect((await plannerRow(personId)).weeks[0]?.committed).toBe(1440);

    await work.allocate(third, personId, {
      ...perDay(240),
      overallocationAck: { reason: "Launch week" },
    });
    const [shown] = (await plannerRow(personId)).weeks;
    expect(shown).toMatchObject({ committed: 2160, isAcknowledged: true });
    expect(shown?.overDays.reduce((sum, { excess }) => sum + excess, 0)).toBe(720);
    const { items, over } = await owner.query(staffing.allocations, {
      publicId,
      ...week,
    });
    expect(items.map((item) => item.overallocationAck).filter(Boolean)).toEqual([
      {
        reason: "Launch week",
        by: "Test Person",
        at: expect.any(String) as string,
        dates: ["2026-11-02", "2026-11-03", "2026-11-05"],
      },
    ]);
    expect(over).toEqual([
      {
        startDate: "2026-11-02",
        endDate: "2026-11-03",
        excess: 480,
        isAcknowledged: true,
      },
      {
        startDate: "2026-11-05",
        endDate: "2026-11-05",
        excess: 240,
        isAcknowledged: true,
      },
    ]);
  });

  it("DOM-007-S3 tentative work stays apart from committed work", async () => {
    const { personId } = await personP();
    const { projectId } = await tentative(50);
    await work.allocate(projectId, personId, percent(2500));
    const row = await plannerRow(personId);
    expect(row.weeks[0]).toMatchObject({
      committed: 0,
      tentative: 360,
      availability: 1440,
    });
  });

  it("DOM-007-S4 half a person leaves 1,680 minutes of a full need open", async () => {
    const { personId } = await personP();
    const { projectId, publicId } = await work.project({ status: "confirmed" });
    const staffingDemandId = newUuid();
    const roleId = await work.role("Researcher");
    await owner.command(staffing.createStaffingDemand, {
      staffingDemandId,
      projectId,
      roleId,
      ...percent(10_000),
    });
    const need = async () =>
      (await owner.query(staffing.projectStaffing, { publicId })).needs[0];
    expect(await need()).toMatchObject({ demand: 2400, covered: 0, unfilled: 2400 });
    await work.allocate(projectId, personId, { ...percent(5000), staffingDemandId });
    expect(await need()).toMatchObject({
      demand: 2400,
      covered: 720,
      unfilled: 1680,
      unfilledFrom: "2026-11-02",
      unfilledTo: "2026-11-06",
    });
    const { items } = await owner.query(staffing.unfilledNeeds, {
      startDate: week.startDate,
      weeks: 1,
    });
    expect(items).toContainEqual(
      expect.objectContaining({
        role: { id: roleId, name: "Researcher" },
        committed: [1680],
        tentative: [0],
      }),
    );
  });

  it("DOM-006 §4 a holiday takes time away from both sides of a need", async () => {
    const { personId } = await work.person();
    const holidayCalendarId = newUuid();
    await owner.command(people.createHolidayCalendar, {
      holidayCalendarId,
      name: "Example Holidays",
    });
    await owner.command(people.setHoliday, {
      holidayCalendarId,
      date: "2026-11-03",
      name: "Example Day",
    });
    await owner.command(people.assignHolidayCalendar, {
      personId,
      holidayCalendarId,
      effectiveFrom: "2026-01-01",
    });
    await work.allocate(await committed(), personId, percent(10_000));
    const row = await plannerRow(personId);
    expect(row.days.capacity).toEqual([480, 0, 480, 480, 480, 0, 0]);
    expect(row.days.committed).toEqual([480, 0, 480, 480, 480, 0, 0]);
    expect(row.closedDays).toEqual([{ date: "2026-11-03", reason: "holiday" }]);
  });

  it("DOM-007-S8 a total is spread to the minute", async () => {
    const { personId } = await personP();
    await work.allocate(await committed(), personId, total(1000));
    const row = await plannerRow(personId);
    expect(row.days.committed).toEqual([333, 333, 0, 334, 0, 0, 0]);
  });

  it("refuses dates on which the person never works", async () => {
    const { personId } = await personP();
    const friday = { startDate: "2026-11-06", endDate: "2026-11-08" };
    for (const effort of [percent(5000), perDay(60), total(60)]) {
      await refuses(
        work.allocate(await committed(), personId, { ...effort, ...friday }),
        "NO_CAPACITY_IN_RANGE",
      );
    }
  });
});

describe("DOM-007 §7 the overbooking policies", () => {
  const overbook = async (reason?: string) => {
    const { personId } = await personP();
    await work.allocate(await committed(), personId, percent(10_000));
    return work.allocate(await committed(), personId, {
      ...percent(1000),
      ...(reason ? { overallocationAck: { reason } } : {}),
    });
  };
  const over = days(["2026-11-02", "2026-11-03", "2026-11-05"], 48);

  it("block refuses, also with a reason", async () => {
    await setPolicy("block");
    await refuses(overbook("Please"), "OVERALLOCATION", { policy: "block", days: over });
    await setPolicy("require_acknowledgement");
  });

  it("warn lets it through and says so", async () => {
    await setPolicy("warn");
    const { warnings } = await overbook();
    expect(warnings).toEqual([
      expect.objectContaining({
        code: "OVERALLOCATION",
        details: { policy: "warn", days: over },
      }),
    ]);
    await setPolicy("require_acknowledgement");
  });

  it("tentative work never needs a reason, and does warn", async () => {
    const { personId } = await personP();
    await work.allocate(await committed(), personId, percent(8000));
    const { projectId } = await tentative(50);
    const { warnings } = await work.allocate(projectId, personId, percent(5000));
    expect(warnings).toEqual([
      expect.objectContaining({
        code: "TENTATIVE_OVERLOAD",
        details: { dates: ["2026-11-02", "2026-11-03", "2026-11-05"] },
      }),
    ]);
  });

  it("only the days of the allocation count, not older conflicts elsewhere", async () => {
    const { personId } = await personP();
    await work.allocate(await committed(), personId, percent(10_000));
    await work.allocate(await committed(), personId, {
      ...percent(10_000),
      endDate: "2026-11-02",
      overallocationAck: { reason: "Kick-off" },
    });
    const { warnings } = await work.allocate(await committed(), personId, {
      ...percent(5000),
      startDate: "2026-11-09",
      endDate: "2026-11-15",
    });
    expect(warnings).toEqual([]);
  });

  it("confirming a project reports the conflicts it makes, and is not refused", async () => {
    const { personId, fullName } = await personP();
    await work.allocate(await committed(), personId, percent(8000));
    const { projectId, publicId } = await tentative(50);
    await work.allocate(projectId, personId, percent(5000));
    const expected = [
      {
        personId,
        fullName,
        days: days(["2026-11-02", "2026-11-03", "2026-11-05"], 144),
      },
    ];
    const before = await owner.query(delivery.projectConsequences, { publicId });
    expect(before.conflicts).toEqual(expected);
    const { result } = await owner.command(delivery.confirmProject, {
      projectId,
      version: 1,
    });
    expect(result.conflicts).toEqual(expected);
    const [event] = await product.database.query<{ changes: object }>(
      "admin",
      "select changes from audit.audit_event where command = 'delivery.confirmProject'",
    );
    expect(event?.changes).toHaveProperty("conflicts");
  });

  it("the preview says all of this before, and in every unit", async () => {
    const { personId } = await personP();
    const first = await committed("First");
    await work.allocate(first, personId, percent(8000));
    const second = await committed("Second");
    const preview = await owner.query(staffing.allocationPreview, {
      personId,
      projectId: second,
      ...percent(5000),
    });
    expect(preview).toMatchObject({
      amounts: { percent: 5000, minutes_per_day: 240, total_minutes: 720 },
      policy: "require_acknowledgement",
      conflicts: days(["2026-11-02", "2026-11-03", "2026-11-05"], 144),
      tentativeOver: [],
    });
    expect(preview.days[0]).toEqual({
      date: "2026-11-02",
      capacity: 480,
      closed: null,
      minutes: { [first]: 384, new: 240 },
    });
    expect((await plannerRow(personId)).weeks[0]?.committed).toBe(1152);
  });
});

describe("DOM-007 §3 needs", () => {
  it("change and close, with the version of now", async () => {
    const { projectId, publicId } = await work.project();
    const staffingDemandId = newUuid();
    await owner.command(staffing.createStaffingDemand, {
      staffingDemandId,
      projectId,
      roleId: await work.role(),
      ...percent(5000),
      priority: "high",
      notes: "Two days a week",
    });
    await owner.command(staffing.updateStaffingDemand, {
      staffingDemandId,
      version: 1,
      effort: total(600),
    });
    const { needs } = await owner.query(staffing.projectStaffing, { publicId });
    expect(needs).toEqual([
      expect.objectContaining({
        mode: "total_minutes",
        demand: 600,
        priority: "high",
        notes: "Two days a week",
        version: 2,
      }),
    ]);
    const cancel = (version: number) =>
      owner.command(staffing.cancelStaffingDemand, { staffingDemandId, version });
    await refuses(cancel(1), "VERSION_CONFLICT");
    await cancel(2);
    await refuses(cancel(3), "WRONG_STATUS", { status: "cancelled" });
    const { personId } = await personP();
    await refuses(
      work.allocate(projectId, personId, { ...percent(100), staffingDemandId }),
      "WRONG_STATUS",
      { status: "cancelled" },
    );
  });

  it("have a working day and a role of this company", async () => {
    const { projectId } = await work.project();
    const create = (values: object) =>
      owner.command(staffing.createStaffingDemand, {
        staffingDemandId: newUuid(),
        projectId,
        roleId: newUuid(),
        ...percent(5000),
        ...values,
      });
    await refuses(create({}), "NOT_FOUND");
    await refuses(
      create({
        roleId: await work.role(),
        startDate: "2026-11-07",
        endDate: "2026-11-08",
      }),
      "NO_CAPACITY_IN_RANGE",
    );
  });
});

describe("DOM-007 §4 allocations", () => {
  const start = async (values: object = percent(5000)) => {
    const { personId } = await personP();
    const { projectId, publicId } = await work.project({ status: "confirmed" });
    const allocationId = await work.allocation(projectId, personId, values);
    const read = async () =>
      (await owner.query(staffing.projectStaffing, { publicId })).allocations[0];
    return { personId, projectId, allocationId, read };
  };

  it("I-STF-2 percent, minutes a day and total each have their limits", async () => {
    const { personId, projectId, allocationId } = await start();
    const wrong = [
      percent(99),
      percent(10_001),
      perDay(0),
      perDay(1441),
      total(0),
      { ...percent(5000), startDate: "2026-11-09" },
    ];
    for (const effort of wrong) {
      await refuses(work.allocate(projectId, personId, effort), "VALIDATION_FAILED");
    }
    for (const values of [
      "value = 10001",
      "value = 99",
      "mode = 'minutes_per_day', value = 1441",
      "mode = 'total_minutes', value = 0",
      "mode = 'other'",
      "end_date = '2026-11-01'",
    ]) {
      await expect(
        product.database.query(
          "admin",
          `update staffing.allocation set ${values} where id = $1`,
          [allocationId],
        ),
        values,
      ).rejects.toThrow(/violates check constraint/);
    }
  });

  it("I-STF-3 fills only a need of its own project", async () => {
    const { personId, projectId, allocationId } = await start();
    const other = await work.project();
    const staffingDemandId = newUuid();
    await owner.command(staffing.createStaffingDemand, {
      staffingDemandId,
      projectId: other.projectId,
      roleId: await work.role(),
      ...percent(5000),
    });
    await refuses(
      work.allocate(projectId, personId, { ...percent(100), staffingDemandId }),
      "NOT_FOUND",
    );
    await refuses(
      owner.command(staffing.changeAllocation, {
        allocationId,
        version: 1,
        staffingDemandId,
      }),
      "NOT_FOUND",
    );
    await expect(
      product.database.query(
        "admin",
        "update staffing.allocation set demand_id = $1 where id = $2",
        [staffingDemandId, allocationId],
      ),
    ).rejects.toThrow(/allocation_demand/);
  });

  it("keeps the role of its day, and is billable as its project is", async () => {
    const { personId } = await personP();
    const designer = await work.role("Designer One");
    await owner.command(people.setPrimaryRole, { personId, roleId: designer });
    const billable = await work.project({ status: "confirmed" });
    const internal = await work.project({
      type: "internal",
      clientId: null,
      billingModel: undefined,
      status: "confirmed",
    });
    await work.allocate(billable.projectId, personId, percent(1000));
    await work.allocate(internal.projectId, personId, percent(1000));
    await owner.command(people.setPrimaryRole, {
      personId,
      roleId: await work.role("Designer Two"),
    });
    for (const [project, isBillable] of [
      [billable, true],
      [internal, false],
    ] as const) {
      const { allocations } = await owner.query(staffing.projectStaffing, {
        publicId: project.publicId,
      });
      expect(allocations).toEqual([
        expect.objectContaining({
          isBillable,
          role: { id: designer, name: "Designer One" },
        }),
      ]);
    }
  });

  it("a change is checked again, without counting the old one", async () => {
    const { allocationId, read } = await start(percent(8000));
    const change = (version: number, values: object) =>
      owner.command(staffing.changeAllocation, { allocationId, version, ...values });
    await change(1, { effort: percent(10_000) });
    await refuses(change(1, { effort: percent(5000) }), "VERSION_CONFLICT");
    await refuses(change(2, { effort: perDay(600) }), "OVERALLOCATION");
    await change(2, {
      effort: perDay(600),
      overallocationAck: { reason: "Agreed" },
    });
    // What does not touch the days leaves the acceptance as it was.
    await change(3, { isBillable: false });
    expect(await read()).toMatchObject({
      mode: "minutes_per_day",
      value: 600,
      isBillable: false,
      version: 4,
      overallocationAck: { reason: "Agreed" },
    });
    await change(4, { effort: percent(5000) });
    expect((await read())?.overallocationAck).toBeNull();
  });

  it("ends on a day, and keeps the minutes before", async () => {
    const { allocationId, read } = await start(total(1000));
    const end = (lastDay: string, version = 1) =>
      owner.command(staffing.endAllocation, { allocationId, version, lastDay });
    await refuses(end("2026-11-08"), "VALIDATION_FAILED");
    await refuses(end("2026-11-01"), "WRONG_STATUS", { status: "not_started" });
    await end("2026-11-04");
    expect(await read()).toMatchObject({ endDate: "2026-11-04", minutes: 666 });
  });

  it("can be removed only before it starts", async () => {
    const past = await start();
    const remove = (allocationId: string) =>
      owner.command(staffing.deleteAllocation, { allocationId, version: 1 });
    await refuses(remove(past.allocationId), "WRONG_STATUS", { status: "started" });
    const soon = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
    const later = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    const future = await start({ ...percent(5000), startDate: soon, endDate: later });
    await remove(future.allocationId);
    expect(await future.read()).toBeUndefined();
    await refuses(remove(future.allocationId), "NOT_FOUND");
  });

  it("is refused on a project that is closed", async () => {
    const { personId, projectId } = await start();
    await owner.command(delivery.cancelProject, { projectId, version: 1, reason: "No" });
    await refuses(work.allocate(projectId, personId, percent(100)), "WRONG_STATUS", {
      status: "cancelled",
    });
  });
});

describe("DOM-002 people who leave", () => {
  it("DOM-002-S5 I-ID-5 a last day lists the work after it, and changes none", async () => {
    const { personId, publicId } = await work.person();
    const { projectId } = await work.project({ name: "January", status: "confirmed" });
    const range = { startDate: "2026-12-01", endDate: "2027-02-28" };
    await work.allocation(projectId, personId, {
      ...percent(2000),
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
    const january = await work.allocation(projectId, personId, {
      ...percent(5000),
      startDate: "2027-01-04",
      endDate: "2027-01-29",
    });
    const list = () => owner.query(staffing.allocations, { publicId, ...range });
    const before = await list();
    const { result } = await owner.command(tenancy.deactivatePerson, {
      personId,
      endDate: "2026-12-31",
    });
    expect(result.affected).toEqual([
      {
        kind: "allocation",
        id: january,
        label: "January",
        startDate: "2027-01-04",
        endDate: "2027-01-29",
      },
    ]);
    const after = await list();
    const facts = (answer: typeof before) =>
      answer.items.map(({ id, startDate, endDate, version }) => ({
        id,
        startDate,
        endDate,
        version,
      }));
    expect(facts(after)).toEqual(facts(before));
  });
});

describe("ARC-003 §5 the longest way to an allocation", () => {
  // The number of statements is checked for every request at the end of this file.
  it("fills a need and accepts an overbooking in one request", async () => {
    const [{ personId }, projectId, roleId] = await Promise.all([
      personP(),
      committed(),
      work.role(),
    ]);
    const staffingDemandId = newUuid();
    await owner.command(staffing.createStaffingDemand, {
      staffingDemandId,
      projectId,
      roleId,
      ...percent(10_000),
    });
    await work.allocate(projectId, personId, percent(5000));
    const allocate = (values = {}) =>
      work.allocate(projectId, personId, {
        ...percent(10_000),
        staffingDemandId,
        ...values,
      });
    await refuses(allocate(), "OVERALLOCATION");
    await allocate({ overallocationAck: { reason: "Agreed" } });
    expect((await plannerRow(personId)).weeks[0]?.isAcknowledged).toBe(true);
  });
});

describe("DOM-009 §3 who sees the staffing", () => {
  it("DOM-009-A4 a Member sees their own bookings and nobody else's", async () => {
    const { visitor, personId } = await product.join(owner, "planned@example.com", [
      "member",
    ]);
    await owner.command(people.createWorkingPattern, {
      workingPatternId: newUuid(),
      personId,
      effectiveFrom: "2026-01-01",
      timeZone: "Europe/London",
      minutes: [480, 480, 480, 480, 480, 0, 0],
    });
    const colleague = await personP();
    const { projectId, publicId } = await work.project({ status: "confirmed" });
    await work.allocate(projectId, personId, percent(5000));
    await work.allocate(projectId, colleague.personId, percent(5000));
    const page = await visitor.query(staffing.planner, {
      startDate: week.startDate,
      weeks: 1,
    });
    expect(page.items.map(({ person }) => person.id)).toEqual([personId]);
    expect(await visitor.responses.at(-1)?.text()).not.toContain(colleague.personId);
    await refuses(
      visitor.query(staffing.allocations, { publicId: colleague.publicId, ...week }),
      "NOT_FOUND",
    );
    await refuses(visitor.query(staffing.projectStaffing, { publicId }), "NOT_FOUND");
    await refuses(
      visitor.query(staffing.unfilledNeeds, { startDate: week.startDate, weeks: 1 }),
      "FORBIDDEN",
    );
    await refuses(
      startWork(visitor).allocate(projectId, personId, percent(100)),
      "FORBIDDEN",
    );
  });

  it("an Admin reads the plan, and leaves the staffing to the Owner", async () => {
    const { visitor } = await product.join(owner, "admin@example.com", ["admin"]);
    const { personId } = await personP();
    await plannerRow(personId, visitor);
    const { projectId } = await work.project({ status: "confirmed" });
    await refuses(
      startWork(visitor).allocate(projectId, personId, percent(100)),
      "FORBIDDEN",
    );
  });
});
