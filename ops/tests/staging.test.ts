import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { repositoryRoot } from "../environment";
import { readAddress } from "../staging/addresses";
import { scramVerifier } from "../staging/database";
import { fillIn } from "../staging/deploy";

describe("PLT-174 the staging configuration", () => {
  const text = readFileSync(join(repositoryRoot, "apps/api/wrangler.jsonc"), "utf8");
  const names = [
    "STAGING_HOST",
    "STAGING_HYPERDRIVE_ID",
    "STAGING_HYPERDRIVE_MAINTENANCE_ID",
    "STAGING_MAIL_FROM",
  ];
  const values = {
    STAGING_HOST: "staging.example.com",
    STAGING_HYPERDRIVE_ID: "a".repeat(32),
    STAGING_HYPERDRIVE_MAINTENANCE_ID: "b".repeat(32),
    STAGING_MAIL_FROM: "no-reply@example.com",
  };

  it("holds no real id: every one is a placeholder that stops a deploy", () => {
    expect(fillIn(text, {}).missing.toSorted()).toEqual(names);
    expect(text).not.toMatch(/account_id|[0-9a-f]{32}/);
    for (const name of names) {
      expect(fillIn(text, { ...values, [name]: undefined }).missing).toEqual([name]);
    }
  });

  it("is complete once every value is there", () => {
    const filled = fillIn(text, values);
    expect(filled.missing).toEqual([]);
    expect(filled.text).toContain('"VPS_BASE_URL": "https://staging.example.com"');
    expect(filled.text).not.toMatch(/"[^"]*<STAGING_[A-Z_]+>[^"]*"/);
  });

  it.each([
    ["STAGING_HOST", "https://staging.example.com"],
    ["STAGING_HOST", "production.example.com"],
    ["STAGING_HYPERDRIVE_ID", "local-only"],
    ["STAGING_MAIL_FROM", 'a@example.com", "x": "'],
  ])("refuses a wrong %s without repeating it", (name, value) => {
    const fill = () => fillIn(text, { ...values, [name]: value });
    expect(fill).toThrow(`${name} does not look right.`);
  });
});

describe("PLT-174 the addresses of the staging database", () => {
  const password = "p".repeat(24);
  const read = (value: string | undefined) =>
    readAddress("app", { STAGING_DATABASE_URL: value });

  it("takes the role with the branch behind its name", () => {
    const url = read(`postgres://vps_app.branch1:${password}@db.example.net:5432/vps`);
    expect(url.hostname).toBe("db.example.net");
  });

  it.each([
    [undefined, "is missing"],
    ["not an address", "is not an address"],
    [`postgres://vps_app:${password}@db.example.net`, "names a database"],
    [`postgres://vps_app:${password}@db.example.net:6432/vps`, "port 5432"],
    [`postgres://vps_owner:${password}@db.example.net/vps`, "sign in as vps_app"],
    ["postgres://vps_app:short@db.example.net/vps", "at least 24 characters"],
    [`postgres://vps_app:${password}@db.production.example.net/vps`, "is not allowed"],
  ])("refuses %s", (value, problem) => {
    expect(() => read(value)).toThrow(problem);
    expect(() => read(value)).not.toThrow(password);
  });
});

it("PLT-174 makes the verifier of RFC 7677, so no statement holds a password", () => {
  const salt = Buffer.from("W22ZaJ0SNY7soEsUEjb6gQ==", "base64");
  expect(scramVerifier("pencil", salt)).toBe(
    "SCRAM-SHA-256$4096:W22ZaJ0SNY7soEsUEjb6gQ==$WG5d8oPm3OtcPnkdi4Uo7BkeZkBFzpcXkuLmtbsT4qY=:wfPLwcE6nTWhTAmQ7tl2KeoiWGPlZqQxSrmfPwDl2dU=",
  );
});
