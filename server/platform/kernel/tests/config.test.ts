import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig } from "../public";

const local = {
  VPS_ENV: "local",
  VPS_BASE_URL: "http://localhost:4100",
  DATABASE_URL: "postgres://vps_app:pw@127.0.0.1:54329/vps",
  DATABASE_MAINTENANCE_URL: "postgres://vps_maintenance:pw@127.0.0.1:54329/vps",
  MAIL_HTTP_URL: "http://127.0.0.1:48025",
  MAIL_FROM: "no-reply@vulto.example.com",
  AUTH_SECRET: "x".repeat(32),
};
const staging = { ...local, VPS_ENV: "staging", VPS_BASE_URL: "https://vps.example.com" };
const onHost = (host: string) => ({
  DATABASE_URL: `postgres://vps_app:pw@${host}/vps`,
  DATABASE_MAINTENANCE_URL: `postgres://vps_maintenance:pw@${host}/vps`,
});

describe("ENG-001 §5 configuration", () => {
  it("accepts the local values", () => {
    expect(parseConfig(local)).toMatchObject({ mode: "local", isSignUpOpen: true });
  });

  it("fails fast, names every setting at fault and repeats no value", () => {
    const parse = () =>
      parseConfig({ ...local, AUTH_SECRET: "short-secret", DATABASE_URL: "mysql://x" });
    expect(parse).toThrow(ConfigError);
    expect(parse).toThrow(/DATABASE_URL.*AUTH_SECRET/);
    expect(parse).not.toThrow(/short-secret|mysql/);
  });

  it.each(["db.prod.example.com", "10.0.0.4", "aws.connect.example.net"])(
    "refuses to start locally against the database host %s",
    (host) => {
      expect(() => parseConfig({ ...local, ...onHost(host) })).toThrow(
        /Refusing to start.*ENG-001 §5/,
      );
    },
  );

  it("accepts the name that Hyperdrive gives a database inside the Worker", () => {
    expect(parseConfig({ ...local, ...onHost("0a1b.hyperdrive.local") }).mode).toBe(
      "local",
    );
  });

  it("refuses to start staging against a production-looking database host", () => {
    expect(() => parseConfig({ ...staging, ...onHost("prod-eu.example.net") })).toThrow(
      /Refusing/,
    );
    expect(parseConfig({ ...staging, ...onHost("staging-eu.example.net") }).mode).toBe(
      "staging",
    );
  });

  it("keeps sign-up closed outside local unless it is opened (PLT-161)", () => {
    const remote = { ...staging, ...onHost("staging-eu.example.net") };
    expect(parseConfig(remote).isSignUpOpen).toBe(false);
    expect(parseConfig({ ...remote, SIGN_UP_OPEN: "true" }).isSignUpOpen).toBe(true);
  });

  it("requires https outside local", () => {
    expect(() =>
      parseConfig({ ...staging, VPS_BASE_URL: "http://vps.example.com" }),
    ).toThrow(/https/);
  });

  it("refuses the published example secret outside local", () => {
    const AUTH_SECRET = "local-only-example-value-not-a-secret";
    expect(parseConfig({ ...local, AUTH_SECRET }).mode).toBe("local");
    expect(() => parseConfig({ ...staging, AUTH_SECRET })).toThrow(/AUTH_SECRET/);
  });

  it("takes an OAuth provider only with both of its values", () => {
    expect(() => parseConfig({ ...local, GOOGLE_CLIENT_ID: "id" })).toThrow(/together/);
    expect(parseConfig({ ...local, GOOGLE_CLIENT_ID: "" }).google).toBeUndefined();
  });
});
