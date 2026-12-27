import { scryptSync } from "node:crypto";
import type { ApiError } from "@vps/api-client";
import { auth, tenancy } from "@vps/contracts";
import { exportUser } from "@vps/server-platform/identity";
import { sha256 } from "@vps/server-platform/kernel";
import { totpCode } from "@vps/test-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { refuses } from "./support/expect";
import { password, startProduct, type Product, type Visitor } from "./support/product";

let product: Product;
beforeAll(async () => {
  product = await startProduct();
});
afterAll(() => product.stop());

let people = 0;
const newEmail = () => `person-${(people += 1)}@example.com`;
const sessionOf = (visitor: Visitor) =>
  product.dependencies
    .createAuthProvider({
      database: product.dependencies.openDatabase(),
      requestId: "test",
      background: () => undefined,
    })
    .getSession(
      new Headers({
        Cookie: [...visitor.cookies]
          .map(([name, value]) => `${name}=${value}`)
          .join("; "),
      }),
    );
type AnyEndpoint = Parameters<Visitor["auth"]>[0];
describe("PLT-161 email and password", () => {
  it("signs up, verifies the address and signs in", async () => {
    const email = newEmail();
    const visitor = product.visitor();
    await visitor.auth(auth.signUp, { name: "Ada Example", email, password });
    expect(visitor.cookies.size).toBe(0);
    await refuses(
      visitor.auth(auth.signIn, { email, password }),
      "AUTHENTICATION_FAILED",
      { reason: "EMAIL_NOT_VERIFIED" },
    );
    await product.settled();
    await visitor.auth(auth.verifyEmail, { token: product.mailbox.token(email) });
    expect(await visitor.auth(auth.signIn, { email, password })).toEqual({
      twoFactorRedirect: false,
    });
    expect(await sessionOf(visitor)).toMatchObject({ activeOrganizationId: null });
  });

  it("DOM-002 §2 creates the User row at the first sign-in, once", async () => {
    const email = newEmail();
    const visitor = product.visitor();
    const rows = () =>
      product.database.query(
        "owner",
        `select display_name, status, auth_subject is not null as linked
         from identity."user" where email = $1`,
        [email],
      );
    await visitor.auth(auth.signUp, { name: "Grace Example", email, password });
    await product.settled();
    await visitor.auth(auth.verifyEmail, { token: product.mailbox.token(email) });
    expect(await rows()).toEqual([]);
    const signIn = async (browser: typeof visitor) => {
      await browser.auth(auth.signIn, { email, password });
      return sessionOf(browser);
    };
    const sessions = await Promise.all([signIn(visitor), signIn(product.visitor())]);
    expect(sessions[0]?.userId).toBe(sessions[1]?.userId);
    expect(await rows()).toEqual([
      { display_name: "Grace Example", status: "active", linked: true },
    ]);
  });

  it("answers the same for a known and an unknown address", async () => {
    const known = newEmail();
    await product.signedIn(known);
    const answers = async (email: string) => {
      const visitor = product.visitor();
      const seen: unknown[] = [];
      for (const [endpoint, input] of [
        [auth.signUp, { name: "Someone", email, password }],
        [auth.requestPasswordReset, { email }],
        [auth.sendVerificationEmail, { email }],
        [auth.signIn, { email, password: "not the password" }],
      ] as const) {
        await visitor.auth(endpoint as AnyEndpoint, input).then(
          (result: unknown) => seen.push(result),
          (error: ApiError) => seen.push([error.status, error.code, error.details]),
        );
      }
      const responses = visitor.responses.map(({ headers }) => headers.getSetCookie());
      return { seen, responses };
    };
    expect(await answers(known)).toEqual(await answers(newEmail()));
  });

  it("tells the owner of an address, and nobody else, that a login exists", async () => {
    const email = newEmail();
    await product.signedIn(email);
    await product.visitor().auth(auth.signUp, { name: "Someone", email, password });
    await product.settled();
    const last = product.mailbox.messages.findLast(({ to }) => to === email);
    expect(last?.subject).toBe("You already have a Vulto login");
  });

  it("resets a forgotten password once, and ends every session", async () => {
    const email = newEmail();
    const visitor = await product.signedIn(email);
    await product.visitor().auth(auth.requestPasswordReset, { email });
    await product.settled();
    const token = product.mailbox.token(email);
    const newPassword = "another long password";
    await product.visitor().auth(auth.resetPassword, { token, newPassword });
    expect(await sessionOf(visitor)).toBeNull();
    await refuses(
      product.visitor().auth(auth.resetPassword, { token, newPassword }),
      "AUTHENTICATION_FAILED",
      { reason: "INVALID_TOKEN" },
    );
    await refuses(
      visitor.auth(auth.signIn, { email, password }),
      "AUTHENTICATION_FAILED",
      { reason: "INVALID_EMAIL_OR_PASSWORD" },
    );
    await visitor.auth(auth.signIn, { email, password: newPassword });
  });

  it("keeps the tokens of links out of the job table and the database", async () => {
    const email = newEmail();
    await product.signedIn(email);
    await product.visitor().auth(auth.requestPasswordReset, { email });
    await product.settled();
    const token = product.mailbox.token(email);
    const stored = await product.database.query(
      "admin",
      `select payload::text as text from jobs.job
       union all select identifier || value from identity.auth_verification`,
    );
    expect(stored.length).toBeGreaterThan(0);
    expect(JSON.stringify(stored)).not.toContain(token);
  });
});

describe("ARC-007 §2 sessions", () => {
  it("never shows the session token to the page", async () => {
    const visitor = await product.signedIn(newEmail());
    await visitor.auth(auth.listSessions, {});
    const [row] = await product.database.query<{ token: string }>(
      "owner",
      "select token from identity.auth_session order by created_at desc limit 1",
    );
    const bodies = await Promise.all(
      visitor.responses.map((response) => response.text()),
    );
    expect(row?.token.length).toBeGreaterThan(20);
    expect(bodies.join()).not.toContain(row?.token);
    const cookie = visitor.responses
      .flatMap(({ headers }) => headers.getSetCookie())
      .find((line) => line.includes("session_token"));
    expect(cookie).toMatch(/^vps\.session_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).not.toMatch(/Domain=/i);
  });

  it("gives every sign-in a new session, listed and revocable at once", async () => {
    const email = newEmail();
    const first = await product.signedIn(email);
    const second = product.visitor();
    await second.auth(auth.signIn, { email, password });
    const sessions = await first.auth(auth.listSessions, {});
    expect(sessions.map(({ isCurrent }) => isCurrent)).toEqual([false, true]);
    await first.auth(auth.revokeSession, { id: sessions[0]?.id ?? "" });
    expect(await sessionOf(second)).toBeNull();
    expect(await sessionOf(first)).not.toBeNull();
  });

  it("cannot revoke the session of somebody else", async () => {
    const victim = await product.signedIn(newEmail());
    const session = await sessionOf(victim);
    const attacker = await product.signedIn(newEmail());
    await attacker.auth(auth.revokeSession, { id: session?.id ?? "" });
    expect(await sessionOf(victim)).not.toBeNull();
  });

  it("ends the other sessions when the password changes, and renews this one", async () => {
    const email = newEmail();
    const here = await product.signedIn(email);
    const elsewhere = product.visitor();
    await elsewhere.auth(auth.signIn, { email, password });
    const before = await sessionOf(here);
    await here.auth(auth.changePassword, {
      currentPassword: password,
      newPassword: "another long password",
    });
    expect(await sessionOf(elsewhere)).toBeNull();
    const after = await sessionOf(here);
    expect(after?.userId).toBe(before?.userId);
    expect(after?.id).not.toBe(before?.id);
  });

  it("signs out", async () => {
    const visitor = await product.signedIn(newEmail());
    const cookies = new Map(visitor.cookies);
    await visitor.auth(auth.signOut, {});
    expect(visitor.cookies.has("vps.session_token")).toBe(false);
    for (const [name, value] of cookies) visitor.cookies.set(name, value);
    expect(await sessionOf(visitor)).toBeNull();
  });

  it("refuses an expired session and a disabled person", async () => {
    const visitor = await product.signedIn(newEmail());
    const session = await sessionOf(visitor);
    const setStatus = (status: string) =>
      product.database.query(
        "owner",
        `update identity."user" set status = $2 where id = $1`,
        [session?.userId, status],
      );
    await setStatus("disabled");
    expect(await sessionOf(visitor)).toBeNull();
    await setStatus("active");
    expect(await sessionOf(visitor)).not.toBeNull();
    await product.database.query(
      "owner",
      "update identity.auth_session set expires_at = now() - interval '1 second' where id = $1",
      [session?.id],
    );
    expect(await sessionOf(visitor)).toBeNull();
  });
});

describe("PLT-161 two-factor", () => {
  it("asks for a code at sign-in, and takes each recovery code once", async () => {
    const email = newEmail();
    const visitor = await product.signedIn(email);
    await refuses(
      visitor.auth(auth.enableTwoFactor, { password: "not the password" }),
      "AUTHENTICATION_FAILED",
      { reason: "INVALID_PASSWORD" },
    );
    const { totpURI, backupCodes } = await visitor.auth(auth.enableTwoFactor, {
      password,
    });
    await visitor.auth(auth.verifyTotp, { code: totpCode(totpURI) });

    const start = async () => {
      const next = product.visitor();
      expect(await next.auth(auth.signIn, { email, password })).toEqual({
        twoFactorRedirect: true,
      });
      expect(await sessionOf(next)).toBeNull();
      return next;
    };
    const withApp = await start();
    await refuses(
      withApp.auth(auth.verifyTotp, { code: "000000" }),
      "AUTHENTICATION_FAILED",
      { reason: "INVALID_CODE" },
    );
    await withApp.auth(auth.verifyTotp, { code: totpCode(totpURI) });
    expect(await sessionOf(withApp)).not.toBeNull();

    const code = backupCodes[0] ?? "";
    const withRecovery = await start();
    await withRecovery.auth(auth.verifyBackupCode, { code });
    expect(await sessionOf(withRecovery)).not.toBeNull();
    await refuses(
      (await start()).auth(auth.verifyBackupCode, { code }),
      "AUTHENTICATION_FAILED",
    );
  });
});

describe("PLT-161 limits", () => {
  // Another address each time: only the limit of the network address counts here.
  it.each([
    ["sign-in", 10, auth.signIn, () => ({ email: newEmail(), password: "wrong" })],
    [
      "sign-up",
      10,
      auth.signUp,
      () => ({ name: "Someone", email: newEmail(), password }),
    ],
    ["reset", 5, auth.requestPasswordReset, () => ({ email: newEmail() })],
    ["two-factor", 10, auth.verifyTotp, () => ({ code: "123456" })],
  ])("stops a visitor who repeats %s", async (_name, max, endpoint, input) => {
    const visitor = product.visitor();
    const attempt = () =>
      visitor.auth(endpoint as AnyEndpoint, input()).then(
        () => "OK",
        (error: ApiError) => error.code,
      );
    for (let count = 0; count < max; count += 1) {
      expect(await attempt()).not.toBe("RATE_LIMITED");
    }
    expect(await attempt()).toBe("RATE_LIMITED");
    const other = product.visitor();
    const answer = await other.auth(endpoint as AnyEndpoint, input()).then(
      () => "OK",
      (error: ApiError) => error.code,
    );
    expect(answer).not.toBe("RATE_LIMITED");
  });

  /** The code and details of each answer, every attempt from a network address of its own. */
  const fromEverywhere = async (
    count: number,
    endpoint: AnyEndpoint,
    input: Record<string, unknown>,
  ) => {
    const answers: { code: string; details?: unknown }[] = [];
    for (let index = 0; index < count; index += 1) {
      answers.push(
        await product
          .visitor()
          .auth(endpoint, input)
          .then(
            () => ({ code: "OK" }),
            ({ code, details }: ApiError) => ({ code, details }),
          ),
      );
    }
    return answers;
  };
  const endWindows = () =>
    product.database.query(
      "admin",
      "update kernel.rate_limit set ends_at = now() - interval '1 second'",
    );
  const isLimited = ({ code }: { code: string }) => code === "RATE_LIMITED";

  it("PLT-168 stops password attempts on one address from many networks, known or not", async () => {
    const known = newEmail();
    await product.signedIn(known);
    await endWindows();
    const wrong = { password: "not the password" };
    const [first, second] = [
      await fromEverywhere(12, auth.signIn, { email: known, ...wrong }),
      await fromEverywhere(12, auth.signIn, { email: newEmail(), ...wrong }),
    ];
    expect(first.map(isLimited)).toEqual(
      Array.from({ length: 12 }, (_, index) => index >= 10),
    );
    expect(first.map(({ code }) => code)).toEqual(second.map(({ code }) => code));
    expect(first.slice(0, 10)).toEqual(second.slice(0, 10));
    for (const { details } of [...first, ...second].filter(isLimited)) {
      const { retryAfterSeconds: wait, ...rest } = details as Record<string, number>;
      expect(rest).toEqual({});
      expect(wait).toBeGreaterThan(14 * 60);
      expect(wait).toBeLessThanOrEqual(15 * 60);
    }
    // Written in capitals it is still the same address, and the right password does not help.
    const right = { email: known.toUpperCase(), password };
    expect(await fromEverywhere(1, auth.signIn, right)).toMatchObject([
      { code: "RATE_LIMITED" },
    ]);
    await endWindows();
    expect(await fromEverywhere(1, auth.signIn, right)).toEqual([{ code: "OK" }]);
  });

  it("PLT-168 sends one address at most five mails an hour, whoever asks", async () => {
    const known = newEmail();
    await product.signedIn(known);
    await endWindows();
    const mails = () => product.mailbox.messages.filter(({ to }) => to === known).length;
    const before = mails();
    for (const email of [known, newEmail()]) {
      const answers = [
        ...(await fromEverywhere(3, auth.requestPasswordReset, { email })),
        ...(await fromEverywhere(2, auth.signUp, { name: "Someone", email, password })),
        ...(await fromEverywhere(1, auth.sendVerificationEmail, { email })),
        ...(await fromEverywhere(1, auth.requestPasswordReset, { email })),
      ];
      expect(answers.map(isLimited)).toEqual([
        ...Array<boolean>(5).fill(false),
        true,
        true,
      ]);
    }
    await product.settled();
    expect(mails() - before).toBe(5);
    await endWindows();
    expect(await fromEverywhere(1, auth.requestPasswordReset, { email: known })).toEqual([
      { code: "OK" },
    ]);
  });

  it("PLT-168 signing in to an address that is not verified sends no more mails than that", async () => {
    const email = newEmail();
    const input = { email, password };
    await product.visitor().auth(auth.signUp, { name: "Someone", ...input });
    const answers = await fromEverywhere(7, auth.signIn, input);
    expect(new Set(answers.map(({ code }) => code))).toEqual(
      new Set(["AUTHENTICATION_FAILED"]),
    );
    await product.settled();
    expect(product.mailbox.messages.filter(({ to }) => to === email)).toHaveLength(5);
  });

  it("PLT-168 the counters hold no address", async () => {
    const rows = await product.database.query<{ key: string }>(
      "admin",
      "select key from kernel.rate_limit",
    );
    expect(rows.length).toBeGreaterThan(5);
    for (const { key } of rows) {
      expect(key).toMatch(/^(command|password|mail):[0-9a-f]{64}$/);
    }
    const addresses = await product.database.query<{ email: string }>(
      "admin",
      "select email from identity.auth_user",
    );
    // A plain hash could be found by trying addresses.
    const plain = addresses.map(({ email }) => sha256(`password:${email}`));
    expect(rows.filter(({ key }) => plain.some((hash) => key.includes(hash)))).toEqual(
      [],
    );
  });

  it("answers only the endpoints of the contracts", async () => {
    const visitor = await product.signedIn(newEmail());
    for (const path of [
      "get-session",
      "update-user",
      "delete-user",
      "change-email",
      "two-factor/send-otp",
      "organization/create",
      "ok",
    ]) {
      for (const method of ["GET", "POST"]) {
        const init = method === "POST" ? { method, body: "{}" } : { method };
        expect((await visitor.send(`/v1/auth/${path}`, init)).status).toBe(404);
      }
    }
  });
});

it("ADR-008 §5 exports a login that another provider can check a password against", async () => {
  const email = newEmail();
  await product.signedIn(email, "Export Example");
  const database = product.dependencies.openDatabase();
  const user = await exportUser(database, email);
  const missing = await exportUser(database, "nobody@example.com");
  await database.close();
  expect(missing).toBeNull();
  expect(user).toMatchObject({ email, emailVerified: true, passkeys: [] });
  const [salt = "", key] = user?.accounts[0]?.passwordHash?.split(":") ?? [];
  const settings = { N: 16_384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 };
  expect(scryptSync(password, salt, 64, settings).toString("hex")).toBe(key);
});

it("ARC-008 §6 logs no secret, token, address or name", async () => {
  await product.settled();
  const text = JSON.stringify(product.lines);
  expect(product.lines.length).toBeGreaterThan(50);
  const tokens = await product.database.query<{ token: string }>(
    "owner",
    "select token from identity.auth_session",
  );
  for (const secret of [
    "example.com",
    "Example",
    "Someone",
    password,
    "another long password",
    product.config.authSecret,
    ...tokens.map(({ token }) => token),
    ...product.mailbox.messages.flatMap(
      ({ text: mail }) => /#token=(\S+)/.exec(mail)?.[1] ?? [],
    ),
  ]) {
    expect(text.includes(secret)).toBe(false);
  }
  expect(product.lines.filter(({ event }) => event === "auth.error")).toEqual([]);
});

describe("other ways to run", () => {
  it("PLT-161 needs an invitation where sign-up is closed", async () => {
    const closed = await startProduct({ settings: { SIGN_UP_OPEN: "false" } });
    try {
      const input = { name: "Someone", email: "new@example.com", password };
      await refuses(closed.visitor().auth(auth.signUp, input), "SIGN_UP_CLOSED");
      await refuses(
        closed.visitor().auth(auth.signUp, { ...input, invitationToken: "guess" }),
        "SIGN_UP_CLOSED",
      );
    } finally {
      await closed.stop();
    }
  });

  it("PLT-174 staging mails the allowed recipients only", async () => {
    const staging = await startProduct({
      settings: {
        VPS_ENV: "staging",
        VPS_BASE_URL: "https://staging.example.com",
        SIGN_UP_OPEN: "true",
        MAIL_ALLOWED_RECIPIENTS: "someone@example.com",
      },
    });
    try {
      for (const email of ["someone@example.com", "stranger@example.org"]) {
        await staging.visitor().auth(auth.signUp, { name: "Somebody", email, password });
      }
      await staging.settled();
      expect(staging.mailbox.messages.map(({ to }) => to)).toEqual([
        "someone@example.com",
      ]);
      const dropped = staging.lines.filter(({ event }) => event === "mail.dropped");
      expect(dropped).toHaveLength(1);
      expect(JSON.stringify(staging.lines)).not.toMatch(/stranger|someone/);
    } finally {
      await staging.stop();
    }
  });

  it("PLT-2 staging without a mail route drops an invitation, and nobody sees an error", async () => {
    const staging = await startProduct({
      settings: { VPS_ENV: "staging", VPS_BASE_URL: "https://staging.example.com" },
      hasNoMail: true,
    });
    try {
      const [company] = await staging.database.seedTenants();
      const owner = await staging.seeded(company, "Olive Owner");
      const { result } = await owner.command(tenancy.inviteMember, {
        email: "guest@example.org",
        fullName: "Some Guest",
        roles: ["member"],
      });
      expect(result.personId).toBeTruthy();
      await staging.settled();
      expect(staging.mailbox.messages).toEqual([]);
      const events = staging.lines.map(({ event }) => event);
      expect(events.filter((event) => event === "mail.dropped")).toHaveLength(1);
      expect(events.filter((event) => /fail|error/.test(event))).toEqual([]);
      expect(JSON.stringify(staging.lines)).not.toMatch(/guest|example\.org/i);
      // And sign-up is closed there.
      const input = { name: "Someone", email: "new@example.com", password };
      await refuses(staging.visitor().auth(auth.signUp, input), "SIGN_UP_CLOSED");
    } finally {
      await staging.stop();
    }
  });

  it.each(["test", "staging", "production"])(
    "ARC-007 §2 names every cookie __Host- in mode %s",
    async (mode) => {
      const secure = await startProduct({
        settings: {
          VPS_ENV: mode,
          VPS_BASE_URL: "https://app.example.com",
          SIGN_UP_OPEN: "true",
          MAIL_ALLOWED_RECIPIENTS: "someone@example.com",
        },
      });
      try {
        const visitor = await secure.signedIn("someone@example.com");
        const { totpURI } = await visitor.auth(auth.enableTwoFactor, { password });
        await visitor.auth(auth.verifyTotp, { code: totpCode(totpURI) });
        const next = secure.visitor();
        await next.auth(auth.signIn, { email: "someone@example.com", password });
        await next.auth(auth.passkeySignInOptions, {});
        const lines = [...visitor.responses, ...next.responses].flatMap(({ headers }) =>
          headers.getSetCookie(),
        );
        expect(lines.length).toBeGreaterThan(3);
        for (const line of lines) {
          expect(line).toMatch(/^__Host-vps\./);
          expect(line).toMatch(/; Secure/);
          expect(line).toMatch(/; HttpOnly/);
          expect(line).toMatch(/; Path=\/(;|$)/);
          expect(line).not.toMatch(/Domain=/i);
        }
      } finally {
        await secure.stop();
      }
    },
  );
});
