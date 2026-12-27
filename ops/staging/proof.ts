// pnpm staging:proof [address]: proves the promises that matter on a running product, over
// HTTP and as the application's own database role (PLT-174). It works against `pnpm dev` and
// against staging, inside the product's limits, with two companies of its own.
//
// Without an address it is staging, with the values that `pnpm staging:setup` kept. With an
// address on this machine it takes everything from .env.local.
import { setTimeout } from "node:timers/promises";
import { auth, queries, type ErrorCode } from "@vps/contracts";
import {
  assertDatabaseHostAllowed,
  isLoopback,
  newUuid,
} from "@vps/server-platform/kernel";
import {
  createTenants,
  endpointName,
  endpoints,
  referencesOf,
  sampleInput,
  seedPassword,
} from "@vps/test-kit";
import { internalPaths } from "../../apps/api/src/app";
import { createVisitor, type Visitor } from "../../apps/api/tests/support/product";
import {
  call,
  idIn,
  inOrganization,
  sample,
  withReferences,
} from "../../apps/api/tests/support/tenants";
import { startWork } from "../../apps/api/tests/support/work";
import { ApiError } from "../../packages/api-client/src";
import { databaseUrls, readEnvironment } from "../environment";
import { main } from "../run";
import { connected, readAddress } from "./addresses";
import {
  makeCompanies,
  newRun,
  organizationTables,
  removeCompanies,
  type Company,
} from "./companies";
import { guardOutput, stagingEnvironment } from "./settings";

const rounds = 8;
const planners = 20;
/** Many people ask for the jobs at once, as they do on a busy day. */
const drains = 20;
const jobCount = 1000;
/** ARC-008 §3 in milliseconds, and ADR-009, whose target is for staging only. */
const budgets = {
  query: { p50: 50, p95: 200, p99: 500 },
  command: { p50: 80, p95: 300, p99: 800 },
  jobsPerSecond: 200,
};

type Target = { base: URL; owner: URL; app: URL; jobsSecret: string };

function readTarget(given: string | undefined): Target {
  const environment = stagingEnvironment();
  const { STAGING_HOST: host, STAGING_JOBS_SECRET: jobsSecret } = environment;
  const address = given ?? (host ? `https://${host}` : "");
  if (!URL.canParse(address)) {
    throw new Error(
      "Usage: pnpm staging:proof http://localhost:4100, or no address for staging once pnpm staging:setup has run.",
    );
  }
  const base = new URL(address);
  if (isLoopback(base.hostname)) {
    const env = readEnvironment();
    const urls = databaseUrls(env);
    const jobsSecret = env.JOBS_SECRET ?? "";
    return { base, owner: new URL(urls.owner), app: new URL(urls.app), jobsSecret };
  }
  assertDatabaseHostAllowed("staging", address);
  if (base.protocol !== "https:") throw new Error("The address has to start with https.");
  if (!jobsSecret) throw new Error("STAGING_JOBS_SECRET is missing.");
  const owner = readAddress("owner", environment);
  return { base, owner, app: readAddress("app", environment), jobsSecret };
}

function assert(isTrue: boolean, problem: string): asserts isTrue {
  if (!isTrue) throw new Error(problem);
}

/** The code of a refusal, or "none". Anything else is an error, and so is "too much". */
async function refusal(work: Promise<unknown>) {
  try {
    await work;
    return { code: "none" as const, answer: "" };
  } catch (error) {
    if (!(error instanceof ApiError) || error.code === "RATE_LIMITED") throw error;
    const { code, status, message, details } = error;
    return { code, answer: JSON.stringify([status, code, message, details]) };
  }
}

/** Waits when the product says that it was too much, as a person would. */
async function patiently<Result>(work: () => Promise<Result>): Promise<Result> {
  for (;;) {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "RATE_LIMITED") throw error;
      await setTimeout(Number(error.details.retryAfterSeconds) * 1000 + 200);
    }
  }
}

const round = (value: number) => Math.round(value * 10) / 10;
function percentiles(times: number[]) {
  const sorted = times.toSorted((a, b) => a - b);
  const at = (share: number) => round(sorted[Math.ceil(sorted.length * share) - 1] ?? 0);
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99) };
}
async function timed(work: () => Promise<unknown>): Promise<number> {
  const startedAt = performance.now();
  await work();
  return performance.now() - startedAt;
}

async function prove(target: Target, companies: Companies): Promise<string[]> {
  const { base, app: appUrl, jobsSecret } = target;
  const { mine, theirs, owners, password } = companies;
  const failures: string[] = [];
  const step = async (name: string, work: () => Promise<string>) => {
    const startedAt = performance.now();
    const took = () => `${round((performance.now() - startedAt) / 1000)} s`;
    try {
      console.log(`  passed  ${name}: ${await work()} (${took()})`);
    } catch (error) {
      failures.push(name);
      const problem = error instanceof Error ? error.message : String(error);
      console.log(`  FAILED  ${name}: ${problem} (${took()})`);
    }
  };
  const visitor = () =>
    createVisitor((path, init) => fetch(new URL(path, base), init), base.origin);
  const signedIn = async (email: string, organization: Company) => {
    const person = visitor();
    await patiently(() => person.auth(auth.signIn, { email, password }));
    person.organizationId = organization.id;
    return person;
  };

  const team: Visitor[] = [];
  for (const { email } of owners) team.push(await signedIn(email, mine));
  let turn = 0;
  /** The next Owner, so that no single person reaches the limit of commands. */
  const anOwner = (): Visitor => team[(turn += 1) % team.length] as Visitor;

  await step("the public password of the sample data opens nothing", async () => {
    const [sampleCompany] = createTenants("S");
    const emails = [owners[0]?.email ?? ""];
    if (!isLoopback(base.hostname)) emails.push(sampleCompany.people[0]?.email ?? "");
    for (const email of emails) {
      const { code } = await patiently(() =>
        refusal(visitor().auth(auth.signIn, { email, password: seedPassword })),
      );
      assert(code === "AUTHENTICATION_FAILED", `A sign-in answered ${code}`);
    }
    return `${emails.length} refused`;
  });

  await step("the jobs address answers like an unknown one", async () => {
    const ask = async (path: string, secret?: string) => {
      const response = await fetch(new URL(path, base), {
        method: "POST",
        headers: secret === undefined ? {} : { Authorization: `Bearer ${secret}` },
      });
      const names = [...response.headers.keys()].toSorted();
      return JSON.stringify([response.status, names, await response.text()]);
    };
    const paths = Object.values(internalPaths);
    for (const secret of [undefined, "", "a-wrong-secret", `${jobsSecret}x`]) {
      const unknown = await ask("/internal/unknown", secret);
      assert(unknown.startsWith("[404"), "An unknown address does not answer 404");
      for (const path of paths) {
        assert((await ask(path, secret)) === unknown, `${path} gives itself away`);
      }
    }
    return `${paths.length} addresses, without a secret and with 3 wrong ones`;
  });

  await step("isolation in the database, as the application's role", () =>
    connected(appUrl, async (client) => {
      const tables = await connected(target.owner, organizationTables);
      const seen: string[] = [];
      for (const { name, key } of tables) {
        const { rows: rights } = await client.query<{ readable: boolean }>(
          "select has_table_privilege($1, 'select') as readable",
          [name],
        );
        if (!rights[0]?.readable) continue;
        const count = async (organizationId: string) => {
          await client.query("begin");
          await client.query("select set_config('app.org_id', $1, true)", [
            organizationId,
          ]);
          const { rows } = await client.query<{ own: number; foreign: number }>(
            `select count(*) filter (where ${key}::text = $1)::int as own,
               count(*) filter (where ${key}::text is distinct from $1)::int as foreign
             from ${name}`,
            [organizationId],
          );
          await client.query("commit");
          return rows[0] ?? { own: 0, foreign: 0 };
        };
        const results = [await count(theirs.id), await count(mine.id), await count("")];
        const leaked = results.reduce((sum, result) => sum + result.foreign, 0);
        assert(leaked === 0, `${name} shows ${leaked} rows of other companies`);
        if (results[0]?.own) seen.push(name);
      }
      assert(seen.length > 15, "The other company has rows in too few tables");
      return `${seen.length} tables with rows of the other company, none of them visible`;
    }),
  );

  await step("isolation over HTTP", async () => {
    const unknown = {
      public: "0".repeat(17),
      key: "NONE-1",
      reference: newUuid(),
      new: newUuid(),
    };
    let requests = 0;
    const refuses = async (
      code: ErrorCode,
      work: () => Promise<unknown>,
      name: string,
    ) => {
      requests += 1;
      const result = await patiently(() => refusal(work()));
      assert(result.code === code, `${name} answered ${result.code}, not ${code}`);
      return result.answer;
    };
    for (const endpoint of withReferences) {
      const name = endpointName(endpoint);
      const valid = sampleInput(endpoint, idIn(mine, sample));
      for (const { name: field, id } of referencesOf(endpoint)) {
        if (!id) continue;
        const attempt = (value: string) =>
          refuses(
            "NOT_FOUND",
            () => call(anOwner(), endpoint, { ...valid, [field]: value }),
            `${name} (${field})`,
          );
        const foreign = await attempt(idIn(theirs, sample)(id));
        assert(foreign === (await attempt(unknown[id.use])), `${name} tells them apart`);
      }
    }
    for (const endpoint of inOrganization) {
      const person = anOwner();
      person.organizationId = theirs.id;
      const input = sampleInput(endpoint, idIn(theirs, sample));
      await refuses(
        "ORGANIZATION_MISMATCH",
        () => call(person, endpoint, input),
        endpointName(endpoint),
      );
      person.organizationId = mine.id;
    }
    const foreignIds = [
      theirs.id,
      ...theirs.people.flatMap(({ id, publicId }) => [id, publicId]),
      ...Object.values(theirs.records).flatMap((records) =>
        records.flatMap(({ id, publicId }) => [id, publicId]),
      ),
    ];
    for (const query of queries) {
      const input = sampleInput(query, idIn(mine, sample));
      const answer = JSON.stringify(await anOwner().query(query, input as never));
      requests += 1;
      const isClean = foreignIds.every((id) => !answer.includes(id));
      assert(isClean, `${endpointName(query)} names a record of the other company`);
    }
    return `${requests} requests to ${endpoints.length} endpoints`;
  });

  const [first] = team;
  assert(first !== undefined, "Nobody is signed in");
  const work = startWork(first);
  const allocators = team.map((person) => startWork(person));
  const allocate = (index: number, ...input: Parameters<typeof work.allocate>) =>
    (allocators[index % allocators.length] ?? work).allocate(...input);
  const projects = await Promise.all(
    Array.from({ length: 4 }, () =>
      patiently(() => work.project({ status: "confirmed" })),
    ),
  );
  const projectId = (index: number) => projects[index % 4]?.projectId ?? "";

  await step(
    `${planners} parallel allocations of one person, ${rounds} times`,
    async () => {
      for (let count = 1; count <= rounds; count += 1) {
        const { personId } = await patiently(() => work.person());
        // 30% each: three fit, the others have to be refused.
        const codes = await Promise.all(
          Array.from({ length: planners }, async (_, index) => {
            const input = { mode: "percent", value: 3000 } as const;
            const { code } = await refusal(
              patiently(() => allocate(index, projectId(index), personId, input)),
            );
            return code;
          }),
        );
        const accepted = codes.filter((code) => code === "none").length;
        const other = codes.filter(
          (code) => code !== "none" && code !== "OVERALLOCATION",
        );
        assert(
          other.length === 0,
          `Round ${count} answered ${[...new Set(other)].join()}`,
        );
        assert(accepted === 3, `Round ${count} accepted ${accepted} of 30%, and 3 fit`);
      }
      return "always 3 accepted, the others refused, no deadlock";
    },
  );

  await step("timings", async () => {
    const health = async () =>
      void (await (await fetch(new URL("/health", base))).arrayBuffer());
    const times = { query: [] as number[], command: [] as number[] };
    const slowest = { name: "", p50: 0 };
    const way: number[] = [];
    for (let run = 0; run < 30; run += 1) way.push(await timed(health));
    // The way there and back is not the server's time.
    const distance = percentiles(way).p50;
    for (const query of queries) {
      const input = sampleInput(query, idIn(mine, sample));
      const samples: number[] = [];
      for (let run = 0; run < 10; run += 1) {
        const person = anOwner();
        const time = await timed(() => person.query(query, input as never));
        samples.push(Math.max(0, time - distance));
      }
      const { p50 } = percentiles(samples);
      if (p50 > slowest.p50) Object.assign(slowest, { name: endpointName(query), p50 });
      times.query.push(...samples);
    }
    const { personId } = await patiently(() => work.person());
    for (let run = 0; run < 40; run += 1) {
      await patiently(async () => {
        const time = await timed(() =>
          allocate(run, projectId(run), personId, {
            staffingDemandId: null,
            mode: "minutes_per_day",
            value: 5,
          }),
        );
        times.command.push(Math.max(0, time - distance));
      });
    }
    const [query, command] = [percentiles(times.query), percentiles(times.command)];
    const list = ({ p50, p95, p99 }: typeof query) => `${p50} / ${p95} / ${p99} ms`;
    const summary = `p50 / p95 / p99 of ${times.query.length} queries ${list(query)}, of ${times.command.length} allocations ${list(command)}; slowest query ${slowest.name} with p50 ${slowest.p50} ms; ${distance} ms for the way there and back taken off`;
    const isWithin = (times: typeof query, budget: typeof query) =>
      times.p50 <= budget.p50 && times.p95 <= budget.p95 && times.p99 <= budget.p99;
    const isFast = isWithin(query, budgets.query) && isWithin(command, budgets.command);
    assert(isFast, `over the budget. ${summary}`);
    return summary;
  });

  await step("jobs per second", async () => {
    const drain = async () => {
      const response = await fetch(new URL(internalPaths.jobs, base), {
        method: "POST",
        headers: { Authorization: `Bearer ${jobsSecret}` },
      });
      assert(response.ok, `The jobs address answered ${response.status}`);
      return ((await response.json()) as { done: number }).done;
    };
    const untilEmpty = async () => {
      let count = 0;
      for (let done = -1; done !== 0; count += done) done = await drain();
      return count;
    };
    await untilEmpty();
    // A real job, about an invitation that is gone. So it sends no mail.
    await connected(appUrl, async (client) => {
      await client.query("begin");
      await client.query("select set_config('app.org_id', $1, true)", [mine.id]);
      await client.query(
        `insert into jobs.job
           (id, org_id, name, version, aggregate_id, correlation_id, payload)
         select gen_random_uuid(), $1, 'tenancy.sendInvitation', 1, gen_random_uuid(),
           'proof', '{}' from generate_series(1, $2)`,
        [mine.id, jobCount],
      );
      await client.query("commit");
    });
    let count = 0;
    const milliseconds = await timed(async () => {
      const counts = await Promise.all(Array.from({ length: drains }, untilEmpty));
      count = counts.reduce((sum, value) => sum + value, 0);
    });
    const perSecond = Math.round((count / milliseconds) * 1000);
    assert(count >= jobCount, `Only ${count} of ${jobCount} jobs were done`);
    const summary = `${perSecond} (${count} jobs, ${drains} requests at a time)`;
    const isEnough = isLoopback(base.hostname) || perSecond >= budgets.jobsPerSecond;
    assert(isEnough, `${summary}, and the target is ${budgets.jobsPerSecond}`);
    return summary;
  });
  return failures;
}
type Companies = Awaited<ReturnType<typeof makeCompanies>>;

if (process.argv[1] === import.meta.filename) {
  guardOutput();
  await main(async () => {
    const target = readTarget(process.argv[2]);
    const run = newRun();
    console.log(`Proof ${run} against ${target.base.origin}`);
    await connected(target.owner, (owner) => removeCompanies(owner));
    let failures: string[];
    try {
      const companies = await connected(target.owner, (owner) =>
        makeCompanies(owner, run),
      );
      failures = await prove(target, companies);
    } finally {
      const removed = await connected(target.owner, (owner) =>
        removeCompanies(owner, run),
      );
      console.log(`Removed ${removed} companies.`);
    }
    if (failures.length > 0) throw new Error(`Not proven: ${failures.join("; ")}.`);
    console.log("Everything holds.");
  });
}
