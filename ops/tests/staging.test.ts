import { X509Certificate } from "node:crypto";
import { rootCertificates, type DetailedPeerCertificate } from "node:tls";
import typescript from "typescript";
import { describe, expect, it } from "vitest";
import { readAddress } from "../staging/addresses";
import { scramVerifier } from "../staging/database";
import { fillIn, readConfiguration, withoutItself } from "../staging/deploy";
import { hidden, keepPrivate } from "../staging/settings";
import { connectionLimits, parseAddress, rootOf } from "../staging/setup";

describe("PLT-174 the staging configuration", () => {
  const text = readConfiguration();
  const names = [
    "STAGING_HOST",
    "STAGING_HYPERDRIVE_ID",
    "STAGING_HYPERDRIVE_MAINTENANCE_ID",
  ];
  const values = {
    STAGING_HOST: "staging.example.com",
    STAGING_HYPERDRIVE_ID: "a".repeat(32),
    STAGING_HYPERDRIVE_MAINTENANCE_ID: "b".repeat(32),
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
    ["STAGING_HOST", 'staging.example.com", "x": "'],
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

describe("PLT-2 the free address, without mail and with closed sign-up", () => {
  const { config } = typescript.parseConfigFileTextToJson("", readConfiguration()) as {
    config: Record<string, unknown> & { env: { staging: Record<string, unknown> } };
  };
  const { staging } = config.env;

  it("asks for nothing but the Worker, its timer and the two connections", () => {
    expect(staging).toMatchObject({ workers_dev: true, preview_urls: false });
    expect(staging).not.toHaveProperty("routes");
    expect(staging).not.toHaveProperty("send_email");
    expect(staging.vars).toEqual({
      VPS_ENV: "staging",
      VPS_BASE_URL: "https://<STAGING_HOST>",
      SIGN_UP_OPEN: "false",
    });
    expect(staging.secrets).toEqual({ required: ["AUTH_SECRET", "JOBS_SECRET"] });
  });

  it("a first deploy differs only in what cannot be there yet", () => {
    const first = JSON.parse(withoutItself(readConfiguration())) as typeof config;
    const { services, triggers, ...rest } = first.env.staging;
    expect([services, triggers]).toEqual([undefined, { crons: [] }]);
    expect({ ...rest, services: staging.services }).toEqual(staging);
    expect({ ...first, env: {} }).toEqual({ ...config, env: {} });
  });
});

describe("PLT-2 what the founder pastes", () => {
  const right = "postgres://postgres.b1:s3cret%2Fpw@db.example.net:5432/postgres";

  it.each([
    "postgresql://postgres.b1:s3cret%2Fpw@db.example.net:5432/postgres?sslmode=verify-full",
    "postgresql://postgres.b1:s3cret%2Fpw@db.example.net:6432/postgres",
    "DATABASE_URL='postgresql://postgres.b1:s3cret%2Fpw@db.example.net:5432/other'",
    "psql 'host=db.example.net port=5432 user=postgres.b1 password=s3cret/pw dbname=postgres sslmode=verify-full'",
  ])("reads %s", (pasted) => {
    const url = parseAddress(pasted);
    expect(url.port || "5432").toBe("5432");
    expect(new URL(right).password).toBe(url.password);
    expect([url.hostname, url.username, url.pathname]).toEqual([
      "db.example.net",
      "postgres.b1",
      "/postgres",
    ]);
  });

  it.each([
    ["", "is not the address"],
    ["mysql://a:b@db.example.net/x", "is not the address"],
    ["postgresql://postgres.b1@db.example.net/postgres", "password is missing"],
    ["postgresql://postgres.b1:********@db.example.net/postgres", "password is missing"],
    [
      "postgresql://postgres.b1:<password>@db.example.net/postgres",
      "password is missing",
    ],
    ["postgresql://a:hidden-word@db.production.example.net/x", "is not allowed"],
  ])("refuses %s and does not repeat it", (pasted, problem) => {
    expect(() => parseAddress(pasted)).toThrow(problem);
    expect(() => parseAddress(pasted)).not.toThrow(/hidden-word/);
  });
});

it("PLT-2 leaves connections free, and never asks for fewer than Cloudflare takes", () => {
  expect(connectionLimits(25)).toEqual({ app: 12, maintenance: 5 });
  expect(connectionLimits(50)).toEqual({ app: 25, maintenance: 10 });
  expect(connectionLimits(1000)).toEqual({ app: 60, maintenance: 20 });
});

it("PLT-2 finds the nearest trusted root, although the chain goes on to an older one", () => {
  const all = rootCertificates.map((text) => new X509Certificate(text));
  const [nearest, older] = all;
  if (!nearest || !older) throw new Error("Node knows no root certificates.");
  const link = (certificate: X509Certificate) =>
    ({ raw: certificate.raw }) as DetailedPeerCertificate;
  const chain = link(nearest);
  chain.issuerCertificate = link(older);
  chain.issuerCertificate.issuerCertificate = chain.issuerCertificate;
  const found = new X509Certificate(rootOf(chain));
  expect(found.fingerprint256).toBe(nearest.fingerprint256);
  expect(() => rootOf(chain, [])).toThrow(/nobody this computer knows/);
});

it("PLT-2 hides every private value, wherever it stands in a text", () => {
  const password = "f00d".repeat(12);
  keepPrivate({
    STAGING_ACCOUNT_ID: "d".repeat(32),
    STAGING_HOST: "vps-staging.somebody.workers.dev",
    STAGING_DATABASE_URL: `postgres://vps_app.br4nch1:${password}@eu.db.example.net:5432/vps`,
    STAGING_SAMPLE_PASSWORD: "a-sample-password",
  });
  const shown = hidden(
    [
      "https://vps-staging.somebody.workers.dev/health",
      "https://another.somebody.workers.dev",
      "connect to eu.db.example.net as vps_app.br4nch1",
      `password ${password}`,
      "postgresql://x:y@unknown.example.net:5432/z",
      "aws-1.horizon.psdb.cloud",
      `connection ${"e".repeat(32)} of ${"d".repeat(32)}`,
      '{"password":"a-sample-password"}',
    ].join("\n"),
  );
  expect(shown).not.toMatch(
    /somebody|db\.example|br4nch1|f00d|unknown\.example|psdb|eeee|dddd|a-sample/,
  );
  expect(shown).toContain("<staging address>");
  // What it says beside them stays readable.
  expect(hidden("Migrations: 15 applied now, 15 in all.")).toBe(
    "Migrations: 15 applied now, 15 in all.",
  );
});
