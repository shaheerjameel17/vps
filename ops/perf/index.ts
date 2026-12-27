// pnpm perf: how fast every query and command is at tier S against the budgets of ARC-008 §3,
// and what row-level security costs at tier M (ADR-005 §3, PLT-4). It works on databases of
// its own, so nothing else should be busy on this machine.
//
//   pnpm perf                 everything
//   pnpm perf --only S        one of S, M and planner (how smoothly it scrolls)
//   pnpm perf --runs 300      more requests of each kind
//
// Times are milliseconds from the request to the whole answer, with a new database connection
// each, as a Worker does it. Sizes are compressed.
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  commands,
  delivery,
  queries,
  staffing,
  type QueryDefinition,
} from "@vps/contracts";
import { endpointName, sampleInput, type SeedOrganization } from "@vps/test-kit";
import { repositoryRoot } from "../environment";
import { main } from "../run";
import { memberRound, workRound } from "./lifecycle";
import { longestFrame, plannerScroll } from "./planner";
import { startProduct, withSeededDatabase, type Sample, type Visitor } from "./product";
import { withoutPolicies } from "./without-policies";

/** ARC-008 §3, server time in milliseconds. */
const budgets = {
  query: { p50: 50, p95: 200, p99: 500 },
  command: { p50: 80, p95: 300, p99: 800 },
};
const maxStatements = 15;
/** Each of these makes a login, and hashing a password is slow on purpose. */
const memberRuns = 20;
/** Requests before the counted ones, so that code and data are warm. */
const warmUp = 10;

function percentile(samples: readonly Sample[], share: number): number {
  const sorted = samples
    .map(({ milliseconds }) => milliseconds)
    .toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

const round = (value: number) => Math.round(value * 10) / 10;
const summary = (samples: readonly Sample[]) => ({
  runs: samples.length,
  p50: round(percentile(samples, 0.5)),
  p95: round(percentile(samples, 0.95)),
  p99: round(percentile(samples, 0.99)),
  statements: Math.max(...samples.map(({ statements }) => statements)),
  kilobytes: round(Math.max(...samples.map(({ bytes }) => bytes)) / 1024),
});

function printTable(head: string[], rows: (string | number)[][]): void {
  const line = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
  const rule = head.map((_, index) => (index ? "--:" : "--"));
  console.log(`${[head, rule, ...rows].map(line).join("\n")}\n`);
}

/** What each query is asked for: the whole list or window of a screen. */
function inputsOf({ people, records }: SeedOrganization) {
  const person = people[8];
  const project = records.project[0];
  const window = { startDate: "2027-01-04", endDate: "2027-03-28" };
  const special: Partial<Record<string, Record<string, unknown>>> = {
    planner: { startDate: "2027-01-04", limit: 100 },
    unfilledNeeds: { startDate: "2027-01-04" },
    capacity: { publicId: person?.publicId, ...window },
    allocations: { publicId: person?.publicId, ...window },
    allocationPreview: {
      personId: person?.id,
      projectId: project?.id,
      ...window,
      mode: "percent",
      value: 5000,
    },
  };
  return (query: QueryDefinition) =>
    special[query.key] ??
    sampleInput(query, ({ object, use }) => {
      const record =
        object === "organization"
          ? { id: "", publicId: "" }
          : object === "person"
            ? person
            : records[object][0];
      if (!record) throw new Error(`The sample data has no ${object}.`);
      if (use === "key") return ("key" in record && record.key) || "";
      return use === "public" ? record.publicId : record.id;
    });
}

async function ask(
  visitor: Visitor,
  query: QueryDefinition,
  input: unknown,
  label: string | null,
) {
  visitor.label = label;
  await visitor.query(query, input as never);
  visitor.label = null;
}

async function baseline(runs: number) {
  const samples = new Map<string, Sample[]>();
  await withSeededDatabase("S", async (urls, [organization]) => {
    const product = await startProduct(urls.app, urls.maintenance);
    const owner = await product.seeded(organization, "Olive Owner");
    const inputOf = inputsOf(organization);
    for (const query of queries) {
      const input = inputOf(query);
      for (let run = -warmUp; run < runs; run += 1) {
        await ask(owner, query, input, run < 0 ? null : endpointName(query));
      }
    }
    for (let run = 0; run < runs; run += 1) await workRound(owner, organization, run);
    for (let run = 0; run < memberRuns; run += 1) {
      await memberRound(product, owner, organization, run);
    }
    for (const [name, counted] of product.samples) samples.set(name, counted);
    await product.stop();
  });
  console.log("\n## Tier S, every query and command\n");
  return [queries, commands].flatMap((endpoints) => {
    const kind = endpoints[0]?.kind ?? "query";
    const budget = budgets[kind];
    const results = endpoints.map((endpoint) => {
      const name = endpointName(endpoint);
      const counted = samples.get(name);
      if (!counted) throw new Error(`${name} was not measured. Add it to ops/perf.`);
      const numbers = summary(counted);
      const isWithin =
        numbers.p50 <= budget.p50 &&
        numbers.p95 <= budget.p95 &&
        numbers.p99 <= budget.p99 &&
        numbers.statements <= maxStatements;
      return { name, ...numbers, isWithin };
    });
    const { p50, p95, p99 } = budget;
    const head = [kind, "runs", `p50 (${p50})`, `p95 (${p95})`, `p99 (${p99})`];
    printTable(
      [...head, `SQL (${maxStatements})`, "kB", "within"],
      results.map(({ isWithin, ...result }) => [
        ...Object.values(result),
        isWithin ? "yes" : "NO",
      ]),
    );
    return results;
  });
}

/** The same requests over the same rows, one with and one without the policies, in turn. */
async function policyCost(runs: number) {
  const results: Record<string, unknown>[] = [];
  const rows: (string | number)[][] = [];
  await withSeededDatabase("M", (urls, [organization]) =>
    withoutPolicies(urls, async (unprotectedUrl) => {
      const on = await startProduct(urls.app, urls.maintenance);
      const off = await startProduct(unprotectedUrl, urls.maintenance);
      const withPolicies = await on.seeded(organization, "Olive Owner");
      const without = await off.seeded(organization, "Olive Owner");
      const project = organization.records.project[0];
      if (!project) throw new Error("The sample data has no project.");
      const cases = [
        {
          name: "Planner, 200 people × 12 weeks",
          query: staffing.planner,
          input: { startDate: "2027-01-04", limit: 200 },
        },
        {
          name: "Task list, 100 rows",
          query: delivery.tasks,
          input: { publicId: project.publicId, category: "open", sort: "status" },
        },
      ];
      for (const { name, query, input } of cases) {
        for (let run = -warmUp; run < runs; run += 1) {
          const label = run < 0 ? null : name;
          // In turn, and neither always follows the other.
          const pair = [withPolicies, without];
          for (const visitor of run % 2 ? pair : pair.reverse()) {
            await ask(visitor, query, input, label);
          }
        }
        const protectedRuns = summary(on.samples.get(name) ?? []);
        const unprotectedRuns = summary(off.samples.get(name) ?? []);
        const difference = (key: "p50" | "p95") =>
          `${round((protectedRuns[key] / unprotectedRuns[key] - 1) * 100)}%`;
        const cost = { p50: difference("p50"), p95: difference("p95") };
        results.push({ name, on: protectedRuns, off: unprotectedRuns, cost });
        rows.push([name, "on", ...Object.values(protectedRuns), cost.p50, cost.p95]);
        rows.push(["", "off", ...Object.values(unprotectedRuns), "", ""]);
      }
      await Promise.all([on.stop(), off.stop()]);
    }),
  );
  console.log("\n## Tier M, row-level security on and off\n");
  const numbers = ["runs", "p50", "p95", "p99", "SQL", "kB"];
  printTable(["query", "policies", ...numbers, "p50 cost", "p95 cost"], rows);
  return results;
}

async function planner(rounds: number) {
  const result = await plannerScroll(rounds);
  const { frames, p50, p95, p99, longest, overBudget, longTasks, longestTask } = result;
  printTable(
    [
      "frames",
      "p50",
      "p95",
      "p99",
      `longest (${longestFrame})`,
      "over",
      "long tasks",
      "longest",
    ],
    [[frames, p50, p95, p99, longest, overBudget, longTasks, longestTask]],
  );
  return result;
}

await main(async () => {
  const { values } = parseArgs({
    options: {
      only: { type: "string" },
      runs: { type: "string" },
    },
  });
  const machine = `${cpus()[0]?.model ?? "unknown"}, Node ${process.version}`;
  console.log(`Measured in-process on ${machine}.`);
  const { only, runs } = values;
  const isAsked = (part: string) => only === undefined || only === part;
  const report = {
    at: new Date().toISOString(),
    machine,
    S: isAsked("S") ? await baseline(Number(runs ?? 100)) : null,
    M: isAsked("M") ? await policyCost(Number(runs ?? 200)) : null,
    planner: isAsked("planner") ? await planner(Number(runs ?? 5)) : null,
  };
  const folder = join(repositoryRoot, "coverage/perf");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "latest.json"), `${JSON.stringify(report, null, 2)}\n`);
});
