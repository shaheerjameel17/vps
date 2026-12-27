// DOM-007-S5, I-STF-1: many people plan the same person at the same moment, each over a
// connection of their own. Without the lock on the resource profile this test fails.
import { delivery, staffing } from "@vps/contracts";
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
  product = await startProduct();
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
    const people = await Promise.all(Array.from({ length: 3 }, () => work.person()));
    const projects = await Promise.all(
      Array.from({ length: 3 }, () => work.project({ status: "confirmed" })),
    );
    const results = await Promise.allSettled([
      ...Array.from({ length: 18 }, (_, index) =>
        work.allocate(
          projects[index % 3]?.projectId ?? "",
          people[Math.floor(index / 3) % 3]?.personId ?? "",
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
    const ids = people.map(({ personId }) => personId);
    const left = items.filter(({ person }) => ids.includes(person.id));
    expect(left.map(({ allocations }) => allocations)).toEqual([[], [], []]);
  });
});
