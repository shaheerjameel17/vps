import { mkdtempSync, copyFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { parseConfig } from "@vps/server-platform/kernel";
import { databaseUrls, repositoryRoot, writeEnvironmentFile } from "../environment";
import { nextPort, planWorktree } from "../worktree";

const folders: string[] = [];
function checkout(options: { database: string; port: number; worktree?: string }) {
  const folder = mkdtempSync(join(tmpdir(), "vps-checkout-"));
  folders.push(folder);
  copyFileSync(join(repositoryRoot, ".env.example"), join(folder, ".env.example"));
  writeEnvironmentFile(folder, options);
  return parseEnv(readFileSync(join(folder, ".env.local"), "utf8"));
}
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

describe("PLT-8 worktrees", () => {
  it("takes an issue ID or the branch name that Linear copies", () => {
    expect(planWorktree("PLT-8")).toEqual({
      issue: "plt-8",
      branch: "plt-8",
      database: "vps_plt_8",
    });
    expect(planWorktree("plt-8-local-services").issue).toBe("plt-8");
    for (const bad of [undefined, "", "main", "../plt-8", "plt-8; rm"]) {
      expect(() => planWorktree(bad)).toThrow(/Usage/);
    }
  });

  it("gives every checkout its own ports", () => {
    expect(nextPort([4100])).toBe(4110);
    expect(nextPort([4100, 4110, 4130])).toBe(4120);
  });

  it("writes a valid environment with its own database, ports and secret", () => {
    const one = checkout({ database: "vps_plt_8", port: 4110, worktree: "plt-8" });
    const two = checkout({ database: "vps_plt_9", port: 4120, worktree: "plt-9" });
    expect(parseConfig(one).databaseUrl).toMatch(/\/vps_plt_8$/);
    expect(parseConfig(one).baseUrl).toBe("http://localhost:4110");
    expect(one.VPS_WORKTREE).toBe("plt-8");
    expect(one.DATABASE_OWNER_URL).not.toBe(two.DATABASE_OWNER_URL);
    expect(one.AUTH_SECRET).not.toBe(two.AUTH_SECRET);
  });

  it("never points the database scripts at another machine", () => {
    const env = {
      ...parseEnv(readFileSync(join(repositoryRoot, ".env.example"), "utf8")),
      DATABASE_ADMIN_URL: "postgres://postgres:pw@db.example.com/postgres",
    } as Record<string, string>;
    expect(() => databaseUrls(env)).toThrow(/Refusing/);
  });
});
