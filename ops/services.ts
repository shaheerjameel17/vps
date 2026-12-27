// pnpm services:up | services:down (ENG-001 §4)
import { main, run } from "./run";

export function servicesUp(): void {
  run("docker", ["compose", "-f", "ops/compose.yaml", "up", "--detach", "--wait"]);
}

if (process.argv[1] === import.meta.filename) {
  await main(() => {
    const action = process.argv[2];
    if (action === "up") return servicesUp();
    // Keeps the volumes, so the databases are still there after the next start.
    if (action === "down")
      return run("docker", ["compose", "-f", "ops/compose.yaml", "down"]);
    throw new Error("Usage: services.ts up | down");
  });
}
