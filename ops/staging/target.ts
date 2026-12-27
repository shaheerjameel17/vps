// The product that a proof or a measurement works against: `pnpm dev` on this machine with the
// values of .env.local, or staging with the values that `pnpm staging:setup` kept.
import { assertDatabaseHostAllowed, isLoopback } from "@vps/server-platform/kernel";
import { seedPassword } from "@vps/test-kit";
import { databaseUrls, readEnvironment } from "../environment";
import { readAddress } from "./addresses";
import { stagingEnvironment } from "./settings";

export type Target = {
  base: URL;
  isLocal: boolean;
  owner: URL;
  app: URL;
  jobsSecret: string;
  /** Of everybody in the sample companies. */
  samplePassword: string;
};

export function readTarget(given: string | undefined): Target {
  const environment = stagingEnvironment();
  const { STAGING_HOST: host, STAGING_JOBS_SECRET: jobsSecret } = environment;
  const address = given ?? (host ? `https://${host}` : "");
  if (!URL.canParse(address)) {
    throw new Error(
      "Name an address, such as http://localhost:4100, or none for staging once pnpm staging:setup has run.",
    );
  }
  const base = new URL(address);
  if (isLoopback(base.hostname)) {
    const env = readEnvironment();
    const urls = databaseUrls(env);
    return {
      base,
      isLocal: true,
      owner: new URL(urls.owner),
      app: new URL(urls.app),
      jobsSecret: env.JOBS_SECRET ?? "",
      samplePassword: seedPassword,
    };
  }
  assertDatabaseHostAllowed("staging", address);
  if (base.protocol !== "https:") throw new Error("The address has to start with https.");
  if (!jobsSecret) throw new Error("STAGING_JOBS_SECRET is missing.");
  return {
    base,
    isLocal: false,
    owner: readAddress("owner", environment),
    app: readAddress("app", environment),
    jobsSecret,
    samplePassword: environment.STAGING_SAMPLE_PASSWORD ?? "",
  };
}
