// PAC-8: when people can work, through the API and the database (DOM-006, DOM-002, DOM-009).
import { headers, people, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { directory, startProduct, type Product, type Visitor } from "./support/product";

const fullWeek = [480, 480, 480, 480, 480, 0, 0];
let product: Product;
let owner: Visitor;
let member: Awaited<ReturnType<Product["join"]>>;
beforeAll(async () => {
  product = await startProduct();
  owner = await product.owner("owner@example.com");
  member = await product.join(owner, "member@example.com", ["member"]);
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

/** Somebody with a full week from the first of January 2026, unless told otherwise. */
async function newPerson(
  options: { startDate?: string; minutes?: number[]; timeZone?: string } = {},
) {
  const personId = newUuid();
  const fullName = `Person ${personId.slice(-6)}`;
  await owner.command(tenancy.createPerson, {
    personId,
    fullName,
    ...(options.startDate ? { startDate: options.startDate } : {}),
  });
  await setPattern(personId, "2026-01-01", options.minutes, options.timeZone);
  const row = (await directory(owner)).find(({ id }) => id === personId);
  return { personId, publicId: row?.publicId ?? "" };
}
async function setPattern(
  personId: string,
  effectiveFrom: string,
  minutes = fullWeek,
  timeZone = "Europe/London",
) {
  const workingPatternId = newUuid();
  await owner.command(people.createWorkingPattern, {
    workingPatternId,
    personId,
    effectiveFrom,
    timeZone,
    minutes,
  });
  return workingPatternId;
}
async function newCalendar(name: string, kind: "holidays" | "closures" = "holidays") {
  const holidayCalendarId = newUuid();
  await owner.command(people.createHolidayCalendar, { holidayCalendarId, name, kind });
  return holidayCalendarId;
}
async function capacityIn(publicId: string, startDate: string, endDate: string) {
  const { days } = await owner.query(people.capacity, { publicId, startDate, endDate });
  return days;
}
const total = (days: { capacity: number }[]) =>
  days.reduce((sum, { capacity }) => sum + capacity, 0);
const ownPage = async (visitor: Visitor) =>
  visitor.query(people.person, {
    publicId: (await visitor.query(tenancy.me, {})).active?.personPublicId ?? "",
  });

describe("DOM-006 §4 capacity", () => {
  it("DOM-006-T1 a week with a holiday and a day off has 1,440 minutes", async () => {
    const { publicId } = await ownPage(member.visitor);
    await setPattern(member.personId, "2026-01-01");
    const calendar = await newCalendar("Test holidays");
    await owner.command(people.setHoliday, {
      holidayCalendarId: calendar,
      date: "2026-03-04",
      name: "Midweek",
    });
    await owner.command(people.assignHolidayCalendar, {
      personId: member.personId,
      holidayCalendarId: calendar,
      effectiveFrom: "2026-01-01",
    });
    const timeOffId = newUuid();
    await member.visitor.command(people.requestTimeOff, {
      timeOffId,
      startDate: "2026-03-06",
      endDate: "2026-03-06",
    });
    const week = () => capacityIn(publicId, "2026-03-02", "2026-03-08");

    // DOM-006-T7: a request alone takes nothing away, and is shown as a risk.
    const waiting = await week();
    expect(total(waiting)).toBe(1920);
    expect(waiting[4]).toMatchObject({ capacity: 480, pendingLeave: 480, leave: 0 });

    await owner.command(people.approveTimeOff, { timeOffId, version: 1 });
    const approved = await week();
    expect(total(approved)).toBe(1440);
    expect(approved[2]).toMatchObject({ holiday: 480, capacity: 0 });
    expect(approved[4]).toMatchObject({ capacity: 0, pendingLeave: 0, leave: 480 });
  });

  it("DOM-006-T5 half a holiday leaves 240 minutes", async () => {
    const { personId, publicId } = await newPerson();
    const holidayCalendarId = await newCalendar("Half days");
    await owner.command(people.setHoliday, {
      holidayCalendarId,
      date: "2026-12-24",
      name: "Afternoon off",
      minutesOff: 240,
    });
    await owner.command(people.assignHolidayCalendar, {
      personId,
      holidayCalendarId,
      effectiveFrom: "2026-01-01",
    });
    const day = () => capacityIn(publicId, "2026-12-24", "2026-12-24");
    expect(total(await day())).toBe(240);
    await owner.command(people.removeHoliday, { holidayCalendarId, date: "2026-12-24" });
    expect(total(await day())).toBe(480);
  });

  it("DOM-006-T6 a holiday on a day that is not worked changes nothing", async () => {
    const { personId, publicId } = await newPerson();
    const holidayCalendarId = await newCalendar("Weekend holidays");
    await owner.command(people.setHoliday, {
      holidayCalendarId,
      date: "2026-05-02",
      name: "Saturday",
    });
    await owner.command(people.assignHolidayCalendar, {
      personId,
      holidayCalendarId,
      effectiveFrom: "2026-01-01",
    });
    const days = await capacityIn(publicId, "2026-04-27", "2026-05-03");
    expect(days[5]).toMatchObject({ date: "2026-05-02", capacity: 0, holiday: 0 });
    expect(total(days)).toBe(2400);
  });

  it("DOM-006-T8 DOM-002-S4 a contractor without a login has capacity from the first day to the last", async () => {
    const { personId, publicId } = await newPerson({ startDate: "2026-03-04" });
    expect(total(await capacityIn(publicId, "2026-03-02", "2026-03-03"))).toBe(0);
    expect(total(await capacityIn(publicId, "2026-03-04", "2026-03-06"))).toBe(1440);
    await owner.command(tenancy.deactivatePerson, { personId, endDate: "2026-03-05" });
    expect(total(await capacityIn(publicId, "2026-03-04", "2026-03-06"))).toBe(960);
  });

  it("DOM-006-T10 a pattern that starts on a Thursday counts from that day", async () => {
    const { personId, publicId } = await newPerson();
    await setPattern(personId, "2026-06-04", [240, 240, 240, 240, 240, 0, 0]);
    const days = await capacityIn(publicId, "2026-06-01", "2026-06-05");
    expect(days.map(({ capacity }) => capacity)).toEqual([480, 480, 480, 240, 240]);
  });

  it("DOM-006-T11 the same date label counts for people in different time zones", async () => {
    const zones = ["Pacific/Auckland", "America/Los_Angeles"];
    for (const timeZone of zones) {
      const { publicId } = await newPerson({ timeZone });
      const days = await capacityIn(publicId, "2026-06-01", "2026-06-01");
      expect(days).toEqual([
        expect.objectContaining({ date: "2026-06-01", capacity: 480 }),
      ]);
    }
  });

  it("applies the company's closures to everybody", async () => {
    const { publicId } = await newPerson();
    const holidayCalendarId = await newCalendar("Closures", "closures");
    await owner.command(people.setHoliday, {
      holidayCalendarId,
      date: "2026-08-14",
      name: "Company day",
    });
    expect(total(await capacityIn(publicId, "2026-08-14", "2026-08-14"))).toBe(0);
    await refuses(
      owner.command(people.createHolidayCalendar, {
        holidayCalendarId: newUuid(),
        name: "More closures",
        kind: "closures",
      }),
      "NAME_IN_USE",
    );
    // They hold for everybody already, so nobody is given them as their own calendar.
    await refuses(
      owner.command(people.assignHolidayCalendar, {
        personId: member.personId,
        holidayCalendarId,
        effectiveFrom: "2026-01-01",
      }),
      "NOT_FOUND",
    );
    await owner.command(people.renameHolidayCalendar, {
      holidayCalendarId,
      name: "Office closed",
    });
    const { items } = await owner.query(people.holidayCalendars, {});
    expect(items.find(({ id }) => id === holidayCalendarId)).toMatchObject({
      name: "Office closed",
      kind: "closures",
      holidays: [{ date: "2026-08-14", name: "Company day", minutesOff: null }],
    });
  });
});

describe("I-CAL-1 working patterns of one person never overlap", () => {
  it("under 12 commands at the same moment, in any order", async () => {
    const { personId, publicId } = await newPerson();
    const months = Array.from({ length: 12 }, (_, index) => index + 1);
    await Promise.all(
      months.map((month) =>
        setPattern(personId, `2027-${String(month).padStart(2, "0")}-01`),
      ),
    );
    const rows = await product.database.query<{ from: string; to: string | null }>(
      "admin",
      `select effective_from::text as from, effective_to::text as to
       from people.working_pattern where person_id = $1 order by effective_from`,
      [personId],
    );
    expect(rows).toHaveLength(13);
    rows.forEach((row, index) => {
      expect(row.to).toBe(rows[index + 1]?.from ?? null);
    });
    expect((await owner.query(people.person, { publicId })).workingPatterns).toHaveLength(
      13,
    );
  });

  it("not even for a statement that skips the command", async () => {
    const { personId } = await newPerson();
    await expect(
      product.database.query(
        "admin",
        `insert into people.working_pattern (id, org_id, person_id, effective_from, timezone, minutes)
         select gen_random_uuid(), org_id, person_id, '2026-02-01', timezone, minutes
         from people.working_pattern where person_id = $1`,
        [personId],
      ),
    ).rejects.toThrow(/working_pattern_overlap/);
  });

  it("refuses a second one for the same date, and an edit of an old version", async () => {
    const { personId, publicId } = await newPerson();
    await refuses(setPattern(personId, "2026-01-01"), "EFFECTIVE_DATE_IN_USE");
    const workingPatternId = await setPattern(personId, "2026-07-01");
    await owner.command(people.changeWorkingPattern, {
      workingPatternId,
      version: 1,
      effectiveFrom: "2025-07-01",
      minutes: [0, 0, 0, 0, 480, 0, 0],
    });
    // It moved before the other one, which now holds from January on.
    expect(total(await capacityIn(publicId, "2025-07-07", "2025-07-13"))).toBe(480);
    expect(total(await capacityIn(publicId, "2026-07-06", "2026-07-12"))).toBe(2400);
    const stale = await refuses(
      owner.command(people.changeWorkingPattern, {
        workingPatternId,
        version: 1,
        timeZone: "UTC",
      }),
      "VERSION_CONFLICT",
    );
    expect(stale.status).toBe(409);
    expect(stale.details).toMatchObject({
      current: { version: 2, effectiveFrom: "2025-07-01" },
    });
  });
});

describe("DOM-009 §4 time off", () => {
  const request = async (visitor: Visitor) => {
    const timeOffId = newUuid();
    await visitor.command(people.requestTimeOff, {
      timeOffId,
      startDate: "2026-09-07",
      endDate: "2026-09-08",
    });
    return { timeOffId, version: 1 };
  };

  it("everybody asks for themselves, and only the Owner approves", async () => {
    const admin = await product.join(owner, "admin@example.com", ["admin"]);
    const mine = await request(member.visitor);
    for (const { visitor } of [admin, member]) {
      await refuses(visitor.command(people.approveTimeOff, mine), "FORBIDDEN");
    }
    // An Admin does not decide about time off, so a colleague's is not found.
    await refuses(admin.visitor.command(people.cancelTimeOff, mine), "NOT_FOUND");
    await owner.command(people.approveTimeOff, mine);
    await refuses(owner.command(people.approveTimeOff, mine), "VERSION_CONFLICT");
    await refuses(
      owner.command(people.approveTimeOff, { ...mine, version: 2 }),
      "WRONG_STATUS",
      { status: "approved" },
    );
    await member.visitor.command(people.cancelTimeOff, { ...mine, version: 2 });
    const theirs = await request(owner);
    await refuses(member.visitor.command(people.cancelTimeOff, theirs), "NOT_FOUND");
    const { timeOff } = await ownPage(member.visitor);
    expect(timeOff.find(({ id }) => id === mine.timeOffId)?.status).toBe("cancelled");
  });
});

describe("GOV-006 D-081 the people directory", () => {
  const raw = async (visitor: Visitor, path: string) => {
    const response = await visitor.send(path, {
      headers: { [headers.organization]: visitor.organizationId ?? "" },
    });
    return { status: response.status, text: await response.text() };
  };

  it("gives a Member the name and work email of active colleagues, and nothing else", async () => {
    const gone = await newPerson();
    await owner.command(tenancy.deactivatePerson, {
      personId: gone.personId,
      endDate: "2026-02-01",
    });
    const active = await directory(owner);
    expect(active.some(({ id }) => id === gone.personId)).toBe(true);
    const { status, text } = await raw(member.visitor, "/v1/people");
    expect(status).toBe(200);
    const answer = JSON.parse(text) as { items: Record<string, unknown>[] };
    const expected = active
      .filter((row) => row.status === "active")
      .map(({ fullName, workEmail }) => ({ fullName, workEmail }));
    expect(answer.items).toHaveLength(expected.length);
    // Equal names follow a one-way key, so their order says nothing.
    expect(answer.items).toEqual(expect.arrayContaining(expected));
    for (const item of answer.items) {
      expect(Object.keys(item).sort()).toEqual(["fullName", "workEmail"]);
    }
  });

  it("reveals no other field through a filter, the cursor or a message", async () => {
    const first = await raw(member.visitor, "/v1/people?limit=1");
    const { nextCursor } = JSON.parse(first.text) as { nextCursor: string };
    const cursor = Buffer.from(nextCursor, "base64url").toString();
    const everybody = await directory(owner);
    for (const { id, publicId } of everybody) {
      expect(cursor).not.toContain(id);
      expect(cursor).not.toContain(publicId);
    }
    const roleId = newUuid();
    await owner.command(people.createRole, { roleId, name: "Designer" });
    const answers = await Promise.all(
      ["status=inactive", "status=active", `roleId=${roleId}`, `roleId=${newUuid()}`].map(
        (filter) => raw(member.visitor, `/v1/people?${filter}`),
      ),
    );
    expect(new Set(answers.map(({ text }) => text)).size).toBe(1);
    expect(answers[0]?.status).toBe(403);
    expect((await raw(member.visitor, "/v1/people?sort=startDate")).status).toBe(400);
  });

  it("pages through everybody without a gap or a repeat", async () => {
    const seen: string[] = [];
    let cursor: string | null | undefined;
    do {
      const page = await member.visitor.query(people.people, {
        limit: 3,
        ...(cursor ? { cursor } : {}),
      });
      seen.push(...page.items.map(({ fullName }) => fullName));
      cursor = page.nextCursor;
    } while (cursor);
    const active = (await directory(owner)).filter(({ status }) => status === "active");
    expect(seen.sort()).toEqual(active.map(({ fullName }) => fullName).sort());
  });

  it("opens the Member's own page and capacity, and no colleague's", async () => {
    const own = await ownPage(member.visitor);
    expect(own).toMatchObject({ id: member.personId });
    const window = { startDate: "2026-03-02", endDate: "2026-03-08" };
    await member.visitor.query(people.capacity, { publicId: own.publicId, ...window });
    const { publicId } = await ownPage(owner);
    await refuses(member.visitor.query(people.person, { publicId }), "NOT_FOUND");
    await refuses(
      member.visitor.query(people.capacity, { publicId, ...window }),
      "NOT_FOUND",
    );
  });

  it("refuses a Member every change of working time and roles", async () => {
    const { personId } = member;
    const attempts = [
      () => member.visitor.command(people.createRole, { roleId: newUuid(), name: "X" }),
      () => member.visitor.command(people.setPrimaryRole, { personId, roleId: null }),
      () =>
        member.visitor.command(people.createWorkingPattern, {
          workingPatternId: newUuid(),
          personId,
          effectiveFrom: "2027-01-01",
          timeZone: "UTC",
          minutes: fullWeek,
        }),
      () => member.visitor.query(people.roles, {}),
      () => member.visitor.query(people.holidayCalendars, {}),
    ];
    for (const attempt of attempts) await refuses(attempt(), "FORBIDDEN");
  });
});

it("PAC-8 shows roles, the current pattern, this week's capacity and time off in the directory", async () => {
  const { personId } = await newPerson({ minutes: [60, 60, 60, 60, 60, 60, 60] });
  const roleId = newUuid();
  await owner.command(people.createRole, { roleId, name: "Developer" });
  await refuses(
    owner.command(people.createRole, { roleId: newUuid(), name: "Developer" }),
    "NAME_IN_USE",
  );
  await owner.command(people.setPrimaryRole, { personId, roleId });
  await owner.command(people.renameRole, { roleId, name: "Engineer" });
  expect((await owner.query(people.roles, {})).items).toContainEqual({
    id: roleId,
    name: "Engineer",
  });
  const { items } = await owner.query(people.people, { roleId });
  expect(items).toEqual([
    expect.objectContaining({
      id: personId,
      primaryRole: { id: roleId, name: "Engineer" },
      pattern: [60, 60, 60, 60, 60, 60, 60],
      weekCapacity: 420,
      nextTimeOff: null,
      pendingTimeOff: 0,
    }),
  ]);
});
