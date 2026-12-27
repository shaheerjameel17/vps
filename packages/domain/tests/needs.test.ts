import { describe, expect, it } from "vitest";
import { needsFromEstimates, type BookedEffort, type EstimatedWork } from "../src/index";

const task = (patch: Partial<EstimatedWork>): EstimatedWork => ({
  roleId: "qa",
  remaining: 600,
  startDate: "2026-12-07",
  dueDate: "2026-12-11",
  ...patch,
});

const run = (work: EstimatedWork[], booked: BookedEffort[] = []) =>
  needsFromEstimates({ today: "2026-11-30", endDate: "2027-03-31", work, booked });

describe("needsFromEstimates", () => {
  it("asks for the effort of a role that nothing covers, over its tasks' dates", () => {
    const work = [task({}), task({ remaining: 300, dueDate: "2026-12-18" })];

    expect(run(work).proposals).toEqual([
      {
        roleId: "qa",
        startDate: "2026-12-07",
        endDate: "2026-12-18",
        estimated: 900,
        covered: 0,
        minutes: 900,
      },
    ]);
  });

  it("takes off what the role has booked inside those dates only", () => {
    const booked: BookedEffort[] = [
      { roleId: "qa", days: { "2026-12-04": 999, "2026-12-07": 200, "2026-12-14": 999 } },
      { roleId: "pm", days: { "2026-12-07": 999 } },
    ];

    expect(run([task({})], booked).proposals[0]).toMatchObject({
      covered: 200,
      minutes: 400,
    });
    expect(run([task({ remaining: 200 })], booked).proposals).toEqual([]);
  });

  it("starts today at the earliest, and ends with the project when there is no due date", () => {
    const late = task({ startDate: "2026-11-02", dueDate: "2026-11-06" });
    const undated = task({ roleId: "pm", startDate: null, dueDate: null });

    expect(run([late, undated]).proposals).toMatchObject([
      { roleId: "qa", startDate: "2026-11-30", endDate: "2026-11-30" },
      { roleId: "pm", startDate: "2026-11-30", endDate: "2027-03-31" },
    ]);
  });

  it("counts, and leaves out, tasks without a role or an estimate", () => {
    const result = run([
      task({ roleId: null }),
      task({ remaining: null }),
      task({ remaining: 0 }),
    ]);

    expect(result).toEqual({ proposals: [], withoutRole: 1, unestimated: 1 });
  });
});
