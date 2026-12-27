// pnpm staging:measure <part>: what PLT-2 asks about staging beside `pnpm staging:proof`. Run
// one at a time, with nothing else going on. No output holds an address, an id or a name.
//
//   policies [--tier S] [--rounds 20]   the cost of row-level security, on `vps_perf`
//   policies --drop                    removes `vps_perf` again
//   worker                             processor time, the timer, the clean-up, the log lines
//   load [address] [--rounds 8]        the first page in a browser that has nothing yet
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";
import { auth, queries } from "@vps/contracts";
import { createTenants, sampleInput, tiers, type Tier } from "@vps/test-kit";
import { internalPaths } from "../../apps/api/src/app";
import { createVisitor } from "../../apps/api/tests/support/product";
import { idIn, sample } from "../../apps/api/tests/support/tenants";
import { main } from "../run";
import { readAddress, withDatabase } from "./addresses";
import { measureFirstLoad } from "./first-load";
import { percentiles, round } from "./numbers";
import { dropMeasurements, measurePolicies } from "./policy-cost";
import { guardOutput, stagingEnvironment } from "./settings";
import { measurementDatabase } from "./setup";
import { readTarget } from "./target";
import { checkLines, openLog, pathOf, type WorkerEvent } from "./worker-logs";

const three = ({ p50, p95, p99 }: ReturnType<typeof percentiles>) =>
  `${p50} / ${p95} / ${p99} ms`;

async function policies(tier: Tier, rounds: number): Promise<void> {
  const environment = stagingEnvironment();
  const [owner, app] = (["owner", "app"] as const).map((role) =>
    withDatabase(readAddress(role, environment), measurementDatabase),
  ) as [URL, URL];
  console.log(`Tier ${tier}, ${rounds} rounds, times inside the database.`);
  for (const result of await measurePolicies(owner, app, tier, rounds)) {
    const { name, statements, on, off, cost } = result;
    console.log(`${name}, ${statements} statements, p50 / p95 / p99:`);
    for (const [label, times] of [
      ["on ", on],
      ["off", off],
    ] as const) {
      console.log(
        `  policies ${label}  ${three(times)} (planning ${times.planning}, execution ${times.execution})`,
      );
    }
    console.log(`  cost          ${cost.p50}% at p50, ${cost.p95}% at p95`);
  }
}

/** Everything that the Worker's own log can tell, in one visit. */
async function worker(): Promise<void> {
  const target = readTarget(undefined);
  const { base, jobsSecret, samplePassword: password } = target;
  const companies = createTenants("S");
  const [company] = companies;
  const log = await openLog(stagingEnvironment().STAGING_ACCOUNT_ID);
  const until = async (isDone: () => boolean, seconds: number, problem: string) => {
    for (const end = performance.now() + seconds * 1000; !isDone();) {
      log.assertOpen();
      if (performance.now() > end) throw new Error(problem);
      await setTimeout(1000);
    }
  };
  const visitor = () =>
    createVisitor((path, init) => fetch(new URL(path, base), init), base.origin);
  let ended: WorkerEvent[];
  let requested = 0;
  try {
    await until(
      () => {
        void fetch(new URL("/health", base)).catch(() => undefined);
        return log.events.length > 0;
      },
      60,
      "The log of the Worker stays empty.",
    );
    // Staging takes 10 sign-ins a minute from one network address, and starts to count again
    // after a minute without any. Each person signs in once, for the limit of an address.
    const people = company.people.filter(({ status }) => status === "active");
    const [owner] = people;
    if (!owner) throw new Error("The sample company has nobody.");
    const someone = visitor();
    await someone.auth(auth.signIn, { email: owner.email, password });
    someone.organizationId = company.id;
    const signInAll = async (from: number, to: number) => {
      for (const { email } of people.slice(from, to)) {
        await visitor().auth(auth.signIn, { email, password });
      }
      return performance.now();
    };
    const pausedAt = await signInAll(1, 9);
    for (const query of queries) {
      await someone.query(query, sampleInput(query, idIn(company, sample)) as never);
      requested += 1;
    }
    // What a careless log would repeat: an address in the query, an id in the path.
    await someone.send(`/v1/people/${owner.publicId}?email=${owner.email}`);
    const cleanUp = await fetch(new URL(internalPaths.cleanUp, base), {
      method: "POST",
      headers: { Authorization: `Bearer ${jobsSecret}` },
    });
    if (!cleanUp.ok) throw new Error(`The clean-up answered ${cleanUp.status}.`);
    await setTimeout(Math.max(0, pausedAt + 65_000 - performance.now()));
    await signInAll(9, 18);
    await until(
      () => log.events.filter(({ event }) => event?.cron).length >= 2,
      200,
      "The timer did not run twice in three minutes.",
    );
    await setTimeout(3000);
  } finally {
    await log.close();
    ended = log.events;
  }

  const times = (events: WorkerEvent[], key: "cpuTime" | "wallTime") => {
    const known = events.flatMap((event) => event[key] ?? []);
    return known.length > 0
      ? `${three(percentiles(known))} of ${known.length}`
      : "unknown";
  };
  const requests = (test: (path: string) => boolean) =>
    ended.filter((event) => test(pathOf(event) ?? ""));
  const signIns = requests((path) => path.endsWith("/sign-in/email"));
  console.log(`Processor time, p50 / p95 / p99:`);
  console.log(`  sign-in      ${times(signIns, "cpuTime")}`);
  console.log(
    `  queries      ${times(
      requests((path) => path.startsWith("/v1/") && !path.startsWith("/v1/auth")),
      "cpuTime",
    )} (${requested} sent)`,
  );
  console.log(
    `  /health      ${times(
      requests((path) => path === "/health"),
      "cpuTime",
    )}`,
  );

  const ticks = ended.filter(({ event }) => event?.cron);
  const jobs = requests((path) => path === internalPaths.jobs);
  const apart = ticks
    .slice(1)
    .map(
      (tick, index) => (tick.eventTimestamp - (ticks[index]?.eventTimestamp ?? 0)) / 1000,
    );
  console.log(
    `Timer: ran ${ticks.length} times by itself (${ticks.map(({ outcome }) => outcome).join(", ")}), ${apart.map(round).join(" and ")} seconds apart.`,
  );
  console.log(
    `  The Worker asked itself for the jobs ${jobs.length} times, answers ${jobs.map(({ event }) => event?.response?.status).join(", ")}.`,
  );
  const cleaned = requests((path) => path === internalPaths.cleanUp);
  console.log(
    `Clean-up: called once, answered ${cleaned.map(({ event }) => event?.response?.status).join(", ")}.`,
  );
  const names = companies.flatMap(({ name, people }) => [
    name,
    ...people.flatMap(({ fullName, email }) => [fullName, email]),
  ]);
  const lines = checkLines(ended, names);
  const exceptions = ended.flatMap((event) => event.exceptions).length;
  console.log(`Log: ${lines.count} lines of the kinds ${lines.kinds.join(", ")}.`);
  console.log(`  Fields: ${lines.fields.join(", ")}. Exceptions: ${exceptions}.`);
  const problems = [...lines.problems];
  if (ticks.some(({ outcome }) => outcome !== "ok")) problems.push("a tick failed");
  if (jobs.length === 0) problems.push("the Worker did not reach itself");
  if (exceptions > 0) problems.push("an exception was thrown");
  if (problems.length > 0) throw new Error(`Not right: ${problems.join("; ")}.`);
  console.log("  No email address, name, web address or path with an id.");
}

async function load(address: string | undefined, runs: number): Promise<void> {
  for (const page of await measureFirstLoad(readTarget(address), runs)) {
    const { painted, paintedWithNearFiles: near } = page;
    console.log(`${page.name}, empty cache, ${runs} times:`);
    console.log(`  looks finished       p50 ${painted.p50}, p75 ${painted.p75} ms`);
    console.log(`  with files near      p50 ${near.p50}, p75 ${near.p75} ms (estimate)`);
    console.log(
      `  first byte ${page.firstByte} ms, nearest city ${page.nearby} ms away, ${page.files} files, ${page.kilobytes} kB`,
    );
  }
}

guardOutput();
await main(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      tier: { type: "string", default: "M" },
      rounds: { type: "string" },
      drop: { type: "boolean", default: false },
    },
  });
  const [part, address] = positionals;
  if (!(values.tier in tiers)) throw new Error("The tiers are S and M.");
  if (part === "policies" && values.drop) {
    await dropMeasurements(
      readAddress("owner", stagingEnvironment()),
      measurementDatabase,
    );
    console.log(`${measurementDatabase} is gone.`);
  } else if (part === "policies") {
    await policies(values.tier as Tier, Number(values.rounds ?? 20));
  } else if (part === "worker") await worker();
  else if (part === "load") await load(address, Number(values.rounds ?? 8));
  else throw new Error("Usage: pnpm staging:measure policies | worker | load");
});
