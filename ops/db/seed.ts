// pnpm db:seed --tier S: two fictional companies to work with (ENG-001 §4, ARC-008 §2).
import { parseArgs } from "node:util";
import {
  createTenants,
  seedPassword,
  seedTenants,
  tiers,
  type Tier,
} from "@vps/test-kit";
import { databaseName, databaseUrls } from "../environment";
import { main } from "../run";
import { withClient } from "./admin";

export async function seedDatabase(tier: Tier): Promise<void> {
  const { owner } = databaseUrls();
  const [first, second] = createTenants(tier);
  await withClient(owner, async (client) => {
    const { rowCount } = await client.query(
      'select 1 from identity."user" where email = $1',
      [first.people[0]?.email],
    );
    if (rowCount) {
      console.log("The sample companies are there already. pnpm db:reset starts afresh.");
      return;
    }
    await seedTenants((text, values) => client.query(text, values), tier);
    console.log(
      `Database ${databaseName(owner)}: added ${first.name} and ${second.name}, ${tiers[tier].people} people each.`,
    );
  });
  console.log(
    `Sign in as ${first.people[0]?.email} with the password "${seedPassword}".`,
  );
}

if (process.argv[1] === import.meta.filename) {
  await main(async () => {
    const { values } = parseArgs({ options: { tier: { type: "string", default: "S" } } });
    if (!(values.tier in tiers)) {
      throw new Error(`Usage: pnpm db:seed --tier ${Object.keys(tiers).join(" | ")}`);
    }
    await seedDatabase(values.tier as Tier);
  });
}
