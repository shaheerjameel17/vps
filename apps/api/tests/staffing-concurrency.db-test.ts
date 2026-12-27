// DOM-007-S5, I-STF-1: many people plan the same person at the same moment, each over a
// connection of their own. Without the locks on the resource profile these tests fail.
import { setTimeout } from "node:timers/promises";
import { delivery, people, staffing, tenancy } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { ApiError } from "@vps/api-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";
import { startWork, type Work } from "./support/work";

const rounds = 8;
const planners = 20;
const week = { startDate: "2027-02-01", endDate: "2027-02-05" };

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

/** Days with more committed work than time that nobody accepted, straight from the rows. */
const overbooked = (personId: string) =>
  product.database.query(
    "admin",
    `select day::date::text as day, sum(480 * value / 10000)::int as minutes
     from staffing.allocation
     join delivery.project on project.id = project_id
     cross join generate_series(allocation.start_date, allocation.end_date, '1 day') as day
     where resource_id = $1 and removed_at is null and overallocation_ack is null
       and project.status = 'confirmed'
     group by day having sum(480 * value / 10000) > 480`,
    [personId],
  );

describe("I-STF-1 20 allocations to one person at once", () => {
  it.each(Array.from({ length: rounds }, (_, round) => round + 1))(
    "DOM-007-S5 round %i leaves no overbooking that nobody accepted",
    async () => {
      const { personId } = await work.person();
      const projects = await Promise.all(
        Array.from({ length: 4 }, () => work.project({ status: "confirmed" })),
      );
      // 30% each: three fit, the others have to be refused.
      const results = await Promise.allSettled(
        Array.from({ length: planners }, (_, index) =>
          work.allocate(projects[index % 4]?.projectId ?? "", personId, {
            ...week,
            mode: "percent",
            value: 3000,
          }),
        ),
      );
      const refused = results.flatMap((result) =>
        result.status === "rejected" ? [result.reason as unknown] : [],
      );
      const codes = refused.map((error) =>
        error instanceof ApiError ? error.code : String(error),
      );
      expect(await overbooked(personId)).toEqual([]);
      // A deadlock or a timeout would show here as another code.
      expect(new Set(codes)).toEqual(new Set(["OVERALLOCATION"]));
      expect(results.length - refused.length).toBe(3);
    },
  );

  it("projects and people in any order never wait for each other", async () => {
    const team = await Promise.all(Array.from({ length: 3 }, () => work.person()));
    const projects = await Promise.all(
      Array.from({ length: 3 }, () => work.project({ status: "confirmed" })),
    );
    const results = await Promise.allSettled([
      ...Array.from({ length: 18 }, (_, index) =>
        work.allocate(
          projects[index % 3]?.projectId ?? "",
          team[Math.floor(index / 3) % 3]?.personId ?? "",
          { ...week, mode: "percent", value: 1000 },
        ),
      ),
      ...projects.map(({ projectId }) =>
        owner.command(delivery.cancelProject, { projectId, version: 1, reason: "Test" }),
      ),
    ]);
    const codes = results.flatMap((result) =>
      result.status === "rejected"
        ? [result.reason instanceof ApiError ? result.reason.code : "other"]
        : [],
    );
    // Whoever came after the end of a project is told so.
    expect(codes.filter((code) => code !== "WRONG_STATUS")).toEqual([]);
    const { items } = await owner.query(staffing.planner, {
      startDate: week.startDate,
      weeks: 1,
    });
    const ids = team.map(({ personId }) => personId);
    const left = items.filter(({ person }) => ids.includes(person.id));
    expect(left.map(({ allocations }) => allocations)).toEqual([[], [], []]);
  });
});

// The profile appears after the allocation has looked for it and before it can write one. Only
// then does the lock take a second statement (PLT-175).
it("ARC-003 §5 the most expensive allocation takes at most 15 statements", async () => {
  const [{ projectId }, roleId] = await Promise.all([
    work.project({ status: "confirmed" }),
    work.role(),
  ]);
  const staffingDemandId = newUuid();
  const personId = newUuid();
  await owner.command(staffing.createStaffingDemand, {
    staffingDemandId,
    projectId,
    roleId,
    ...fullTime,
  });
  await owner.command(tenancy.createPerson, { personId, fullName: "New Name" });
  // Somebody else gives the person a working pattern, and saves it once the allocation waits.
  const pattern = product.database.query(
    "admin",
    `do $$ begin
       insert into people.resource_profile (org_id, id)
         values ('${owner.organizationId}', '${personId}');
       insert into people.working_pattern
         (id, org_id, person_id, effective_from, timezone, minutes)
         values (gen_random_uuid(), '${owner.organizationId}', '${personId}',
           '2026-01-01', 'Europe/London', '{480,480,480,480,480,0,0}');
       for round in 1..500 loop
         perform pg_sleep(0.01);
         if exists (
           select from pg_locks as waiting
           join pg_locks as held using (transactionid)
           where held.pid = pg_backend_pid() and held.granted and not waiting.granted
         ) then return; end if;
       end loop;
       raise exception 'Nobody waited for the profile.';
     end $$`,
  );
  await setTimeout(50);
  const allocated = work.allocate(projectId, personId, {
    ...week,
    mode: "minutes_per_day",
    value: 600,
    staffingDemandId,
    overallocationAck: { reason: "Agreed with the client." },
  });
  await Promise.all([pattern, allocated]);
  await product.settled();
  const line = product.lines.findLast(
    ({ route }) => route === "staffing.allocateResource",
  );
  expect(line?.status).toBe(200);
  expect(line?.statements).toBeLessThanOrEqual(15);
});

/** The two answers to requests that start together. Only these refusals are all right. */
async function together<First, Second>(
  first: Promise<First>,
  second: Promise<Second>,
  allowed: string[] = [],
): Promise<[First | null, Second | null]> {
  const [one, two] = await Promise.allSettled([first, second]);
  const codes = [one, two].flatMap((result) =>
    result.status === "rejected"
      ? [
          result.reason instanceof ApiError
            ? result.reason.code
            : String(result.reason as unknown),
        ]
      : [],
  );
  // A deadlock or a timeout would show here as another code.
  expect(codes.filter((code) => !allowed.includes(code))).toEqual([]);
  return [
    one.status === "fulfilled" ? one.value : null,
    two.status === "fulfilled" ? two.value : null,
  ];
}

const fullTime = { ...week, mode: "percent", value: 10_000 } as const;
const confirm = async (projectId: string) => {
  const { result } = await owner.command(delivery.confirmProject, {
    projectId,
    version: 1,
  });
  return result.conflicts.map(({ personId }) => personId);
};

/** Runs the rounds one after another, and counts those in which nobody was told. */
async function silentRounds(round: (count: number) => Promise<boolean>): Promise<number> {
  let silent = 0;
  for (let count = 0; count < 20; count += 1) if (!(await round(count))) silent += 1;
  return silent;
}

describe("DOM-007 §7 a report on a person's work misses nothing that is saved beside it", () => {
  it("DOM-007-S5 a confirmation and an allocation: one of them tells of the conflict", async () => {
    const silent = await silentRounds(async () => {
      const [{ personId }, tentative, confirmed] = await Promise.all([
        work.person(),
        work.project(),
        work.project({ status: "confirmed" }),
      ]);
      await work.allocate(tentative.projectId, personId, fullTime);
      const [conflicts, allocated] = await together(
        confirm(tentative.projectId),
        work.allocate(confirmed.projectId, personId, fullTime),
        ["OVERALLOCATION"],
      );
      return allocated === null || conflicts?.includes(personId) === true;
    });
    expect(silent).toBe(0);
  });

  it("two confirmations that share people: at least one tells of the conflict", async () => {
    const silent = await silentRounds(async () => {
      const team = await Promise.all([work.person(), work.person()]);
      const projects = await Promise.all([work.project(), work.project()]);
      // Booked in opposite orders, so that only the order of the locks prevents a deadlock.
      for (const [index, { projectId }] of projects.entries()) {
        for (const { personId } of index === 0 ? team : team.toReversed()) {
          await work.allocate(projectId, personId, fullTime);
        }
      }
      const [first, second] = projects.map(({ projectId }) => confirm(projectId));
      const reports = await together(
        first ?? Promise.resolve([]),
        second ?? Promise.resolve([]),
      );
      return team.every(({ personId }) =>
        reports.some((report) => report?.includes(personId)),
      );
    });
    expect(silent).toBe(0);
  });

  describe("a last day and an allocation: the last day lists it, or it is refused", () => {
    // Both reports are read before the end of the transaction. A pause there makes room for
    // everything that another request could do in the meantime.
    beforeAll(() =>
      product.database.query(
        "admin",
        `create function audit.pause() returns trigger language plpgsql as $$
         begin perform pg_sleep(0.06); return new; end $$;
         create trigger pause before insert on audit.audit_event for each row
         when (new.command = 'tenancy.deactivatePerson') execute function audit.pause()`,
      ),
    );

    const lastDay = async (
      personId: string,
      count: number,
      allocate: () => ReturnType<Work["allocate"]>,
    ) => {
      // Each goes first in half of the rounds, by 1 to 10 milliseconds.
      const start = count - 10;
      const deactivate = async () => {
        await setTimeout(Math.max(start, 0));
        const endDate = "2027-01-29";
        return owner.command(tenancy.deactivatePerson, { personId, endDate });
      };
      const book = async () => {
        await setTimeout(Math.max(-start, 0));
        return allocate();
      };
      const [ended, allocated] = await together(deactivate(), book(), [
        "NO_CAPACITY_IN_RANGE",
      ]);
      const ids = ended?.result.affected.map(({ id }) => id);
      return allocated === null || ids?.includes(allocated.result.allocationId) === true;
    };

    it("I-ID-5 for a person with a resource profile", async () => {
      const silent = await silentRounds(async (count) => {
        const [{ personId }, { projectId }] = await Promise.all([
          work.person(),
          work.project({ status: "confirmed" }),
        ]);
        return lastDay(personId, count, () =>
          work.allocate(projectId, personId, fullTime),
        );
      });
      expect(silent).toBe(0);
    });

    // Nobody can be booked before they have a working pattern, which is what creates their
    // profile. So the last day finds none, and both follow before it is saved.
    it("I-ID-5 for a person without a resource profile", async () => {
      const silent = await silentRounds(async (count) => {
        const personId = newUuid();
        const [{ projectId }] = await Promise.all([
          work.project({ status: "confirmed" }),
          owner.command(tenancy.createPerson, { personId, fullName: "New Name" }),
        ]);
        return lastDay(personId, count, async () => {
          await owner.command(people.createWorkingPattern, {
            workingPatternId: newUuid(),
            personId,
            effectiveFrom: "2026-01-01",
            timeZone: "Europe/London",
            minutes: [480, 480, 480, 480, 480, 0, 0],
          });
          return work.allocate(projectId, personId, fullTime);
        });
      });
      expect(silent).toBe(0);
    });
  });
});
