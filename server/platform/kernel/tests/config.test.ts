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
  JOBS_SECRET: "j".repeat(32),
};
const staging = {
  ...local,
  VPS_ENV: "staging",
  VPS_BASE_URL: "https://vps.example.com",
  MAIL_HTTP_URL: "",
  EMAIL: {},
  MAIL_ALLOWED_RECIPIENTS: "kim@example.com, Sam@example.org",
};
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

  it.each(["AUTH_SECRET", "JOBS_SECRET"])(
    "refuses the published example value of %s outside local",
    (name) => {
      const example = { [name]: "local-only-example-value-not-a-secret" };
      const remote = { ...staging, ...onHost("staging-eu.example.net") };
      expect(parseConfig({ ...local, ...example }).mode).toBe("local");
      expect(() => parseConfig({ ...remote, ...example })).toThrow(new RegExp(name));
    },
  );

  describe("PLT-174 mail", () => {
    const remote = { ...staging, ...onHost("staging-eu.example.net") };

    it("goes out one way: never two, never none", () => {
      expect(parseConfig(local).mail?.catcherUrl).toBe(local.MAIL_HTTP_URL);
      expect(parseConfig(remote).mail?.catcherUrl).toBeNull();
      for (const wrong of [
        { ...local, EMAIL: {} },
        { ...local, MAIL_HTTP_URL: "" },
      ]) {
        expect(() => parseConfig(wrong)).toThrow(/exactly one mail route/);
      }
    });

    it("PLT-2 has no route on staging alone, and only there", () => {
      const none = { MAIL_HTTP_URL: "", EMAIL: undefined, MAIL_FROM: undefined };
      expect(parseConfig({ ...remote, ...none }).mail).toBeNull();
      for (const other of [
        { ...remote, VPS_ENV: "production" },
        { ...local, VPS_ENV: "local" },
        { ...local, VPS_ENV: "test" },
      ]) {
        expect(() => parseConfig({ ...other, ...none })).toThrow(
          /exactly one mail route/,
        );
      }
    });

    it("needs a sender wherever there is a route", () => {
      for (const env of [local, remote, { ...remote, VPS_ENV: "production" }]) {
        for (const MAIL_FROM of [undefined, "", "nobody"]) {
          expect(() => parseConfig({ ...env, MAIL_FROM })).toThrow(/MAIL_FROM/);
        }
      }
    });

    it("never goes to the mail catcher outside local", () => {
      const caught = { MAIL_HTTP_URL: local.MAIL_HTTP_URL, EMAIL: undefined };
      for (const VPS_ENV of ["staging", "production"]) {
        expect(() => parseConfig({ ...remote, ...caught, VPS_ENV })).toThrow(/catcher/);
      }
    });

    it("needs a list of recipients on staging, and names none of them", () => {
      expect(parseConfig(remote).mail?.allowedRecipients).toEqual([
        "kim@example.com",
        "sam@example.org",
      ]);
      for (const MAIL_ALLOWED_RECIPIENTS of [undefined, "", "kim@example.com,oops"]) {
        const parse = () => parseConfig({ ...remote, MAIL_ALLOWED_RECIPIENTS });
        expect(parse).toThrow(/MAIL_ALLOWED_RECIPIENTS/);
        expect(parse).not.toThrow(/kim|oops/);
      }
      const production = { ...remote, VPS_ENV: "production" };
      expect(parseConfig(production).mail?.allowedRecipients).toBeNull();
    });
  });

  it("takes an OAuth provider only with both of its values", () => {
    expect(() => parseConfig({ ...local, GOOGLE_CLIENT_ID: "id" })).toThrow(/together/);
    expect(parseConfig({ ...local, GOOGLE_CLIENT_ID: "" }).google).toBeUndefined();
  });
});
