// pnpm setup: everything a new checkout needs, safe to run again (ENG-001 §4).
import { existsSync } from "node:fs";
import { prepareDatabase } from "./db/cli";
import { seedDatabase } from "./db/seed";
import {
  envPath,
  readEnvironment,
  repositoryRoot,
  writeEnvironmentFile,
} from "./environment";
import { main } from "./run";
import { servicesUp } from "./services";

await main(async () => {
  if (!existsSync(envPath())) {
    writeEnvironmentFile(repositoryRoot, { database: "vps", port: 4100 });
    console.log("Wrote .env.local with local-only values.");
  }
  servicesUp();
  await prepareDatabase({ reset: false });
  await seedDatabase("S");
  console.log(
    `Ready. Start the app with "pnpm dev", then open ${readEnvironment().VPS_BASE_URL}`,
  );
});
