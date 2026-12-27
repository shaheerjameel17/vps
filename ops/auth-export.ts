// pnpm auth:export-user <email> <file>: one person's login, to move it to another provider
// (ADR-008 §5). The file holds a password hash, so only its owner can read it.
import { writeFileSync } from "node:fs";
import { exportUser } from "@vps/server-platform/identity";
import { openDatabase } from "@vps/server-platform/kernel";
import { databaseUrls } from "./environment";
import { main } from "./run";

await main(async () => {
  const [email, file] = process.argv.slice(2);
  if (!email || !file) throw new Error("Usage: pnpm auth:export-user <email> <file>");
  const database = openDatabase(databaseUrls().app);
  try {
    const user = await exportUser(database, email);
    if (!user) throw new Error("Nobody signs in with this address.");
    writeFileSync(file, `${JSON.stringify(user, null, 2)}\n`, {
      mode: 0o600,
      flag: "wx",
    });
    console.log(`Written: ${file}`);
  } finally {
    await database.close();
  }
});
