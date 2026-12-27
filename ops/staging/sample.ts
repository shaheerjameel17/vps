// pnpm staging:sample: the two fictional companies on staging, with a password that nobody else
// knows (PLT-2). Run again, it makes a new password, ends the sessions and adds nothing.
import { randomBytes } from "node:crypto";
import { createTenants, seedPassword, seedTenants, setSeedPassword } from "@vps/test-kit";
import { main } from "../run";
import { connected, readAddress } from "./addresses";
import {
  guardOutput,
  keepPrivate,
  saveSettings,
  settingsPath,
  stagingEnvironment,
} from "./settings";

const companies = createTenants("S");
/** The Owner of the first company, who can do everything there. */
export const sampleOwner = companies[0].people[0]?.email ?? "";
export const newPassword = () => randomBytes(18).toString("base64url");

/** Adds the companies once. Returns false when they were there, with whatever password. */
export async function addSample(owner: URL, password: string): Promise<boolean> {
  refusePublic(password);
  return connected(owner, async (client) => {
    const { rowCount } = await client.query(
      'select from identity."user" where email = $1',
      [sampleOwner],
    );
    if (rowCount) return false;
    const query = (text: string, values?: unknown[]) => client.query(text, values);
    await seedTenants(query, "S", companies, password);
    return true;
  });
}

export async function changeSamplePassword(owner: URL, password: string): Promise<void> {
  refusePublic(password);
  await connected(owner, (client) =>
    setSeedPassword((text, values) => client.query(text, values), companies, password),
  );
}

function refusePublic(password: string): void {
  if (password === seedPassword || password.length < 16) {
    throw new Error("The sample company needs a random password of its own.");
  }
}

if (process.argv[1] === import.meta.filename) {
  guardOutput();
  await main(async () => {
    const owner = readAddress("owner", stagingEnvironment());
    const password = newPassword();
    // Kept first: a password that is set and lost would shut everybody out.
    keepPrivate(saveSettings({ STAGING_SAMPLE_PASSWORD: password }));
    const isNew = await addSample(owner, password);
    if (!isNew) await changeSamplePassword(owner, password);
    console.log(
      `${isNew ? "Added the sample companies" : "The sample companies were there; they have a new password"}. Sign in as ${sampleOwner}. The password is in ${settingsPath()}, and pnpm staging:setup shows it at its end.`,
    );
  });
}
