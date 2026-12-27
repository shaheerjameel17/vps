import { describe, expect, it } from "vitest";
import { percentiles } from "../staging/numbers";
import { dropMeasurements, inline } from "../staging/policy-cost";
import {
  checkLines,
  createSplitter,
  pathOf,
  type WorkerEvent,
} from "../staging/worker-logs";

const event = (...lines: unknown[]): WorkerEvent => ({
  outcome: "ok",
  eventTimestamp: 1,
  logs: [{ message: lines.map((line) => JSON.stringify(line)) }],
  exceptions: [],
  event: { request: { url: "https://staging.example.com/v1/x?a=b", method: "GET" } },
});

describe("PLT-2 the numbers", () => {
  it("takes the value that a share of all is at or below", () => {
    const values = Array.from({ length: 100 }, (_, index) => 100 - index);
    expect(percentiles(values)).toEqual({ p50: 50, p75: 75, p95: 95, p99: 99 });
  });
});

describe("PLT-2 a statement with its values inside", () => {
  it("keeps each kind of value, and lets none end its own quotes", () => {
    const values = ["it's", 7, null, true, ["a", 'b"c'], new Date(0)];
    expect(inline({ text: "select $1, $2, $3, $4, $5, $6", values })).toBe(
      `select 'it''s', '7', null, 'true',  E'{"a","b\\\\"c"}', '1970-01-01T00:00:00.000Z'`,
    );
  });
  it("tells $1 from $10", () => {
    const values = Array.from({ length: 10 }, (_, index) => index);
    expect(inline({ text: "$1 $10", values })).toBe("'0' '9'");
  });
});

describe("PLT-2 the measurement database", () => {
  it.each(["vps", "postgres", "vps_performance; drop", "production"])(
    "never drops %s",
    async (name) => {
      const nowhere = new URL("postgres://nobody:nothing@127.0.0.1:1/none");
      await expect(dropMeasurements(nowhere, name)).rejects.toThrow("no measurement");
    },
  );
});

describe("PLT-2 the live log", () => {
  it("cuts events out of a stream, wherever its parts end", () => {
    const found: WorkerEvent[] = [];
    const split = createSplitter((entry) => void found.push(entry));
    const text = [event({ event: "a" }), event({ event: "b" })]
      .map((entry) => `${JSON.stringify(entry, null, 2)}\n`)
      .join("");
    for (const part of text.match(/[^]{1,7}/g) ?? []) split(part);
    expect(found).toHaveLength(2);
    expect(found.map(pathOf)).toEqual(["/v1/x", "/v1/x"]);
  });

  it("finds nothing wrong with our own lines", () => {
    const line = { level: "info", event: "request", route: "/v1/people/{publicId}" };
    const result = checkLines([event(line)], ["Olive Owner"]);
    expect(result).toMatchObject({ count: 1, kinds: ["request"], problems: [] });
  });

  it.each([
    ["an email address", { event: "x", reason: "to olive@example.com" }],
    ["a name", { event: "x", reason: "for OLIVE owner" }],
    ["a web or database address", { event: "x", reason: "https://a.example" }],
    ["a request path with an id", { event: "x", route: "/v1/people/a8Kd02mfnq" }],
    ["the field rate", { event: "x", rate: 100 }],
  ])("reports %s, and does not repeat it", (problem, line) => {
    const { problems } = checkLines([event(line)], ["Olive Owner"]);
    expect(problems).toEqual([`x: ${problem}`]);
  });

  it("reports a line that is not ours", () => {
    const strange = { ...event(), logs: [{ message: ["hello olive@example.com"] }] };
    expect(checkLines([strange], []).problems).toEqual([
      "a line that is not one of ours",
    ]);
  });
});
