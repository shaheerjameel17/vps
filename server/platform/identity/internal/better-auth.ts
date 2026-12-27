import { passkey } from "@better-auth/passkey";
import { auth as endpoints } from "@vps/contracts";
import { betterAuth } from "better-auth";
import { twoFactor } from "better-auth/plugins/two-factor";
import {
  AppError,
  describeError,
  newUuid,
  type Config,
  type CountAttempt,
  type Database,
  type Logger,
  type Session,
} from "../../kernel/public";
import type { DB } from "../db/types";
import { queueMail, type MailKind } from "./mail";
import type { AuthProvider } from "./provider";
import { ensureUser, listSessions, readUser, revokeSession } from "./users";

export const authPath = "/v1/auth";
const day = 24 * 60 * 60;
const minute = 60;

export type AuthRequest = {
  config: Config;
  database: Database;
  requestId: string;
  logger: Logger;
  background: (work: Promise<unknown>) => void;
  drainJobs: () => Promise<unknown>;
  countAttempt: CountAttempt;
  /** Whether this address may sign up while sign-up is closed. */
  isInvited: (email: string, invitationToken: string) => Promise<boolean>;
};

/** Better Auth for one request, because it holds that request's database connection. */
export function createBetterAuthProvider(request: AuthRequest): AuthProvider {
  const { config, database } = request;
  const instance = createInstance(request);

  async function getSession(headers: Headers): Promise<Session | null> {
    const found = await instance.api.getSession({ headers });
    if (!found) return null;
    const user = await readUser(database, found.user.id);
    if (user.status !== "active") return null;
    return {
      id: found.session.id,
      userId: user.id,
      activeOrganizationId:
        found.session.activeOrganizationId ?? user.lastOrganizationId ?? null,
    };
  }

  async function requireSession(headers: Headers): Promise<{ id: string; user: string }> {
    const found = await instance.api.getSession({ headers });
    if (!found) throw new AppError("UNAUTHENTICATED");
    return { id: found.session.id, user: found.user.id };
  }

  /** Hands the request on, and lets through only what the contracts name. */
  async function forward(
    endpoint: endpoints.AuthEndpoint,
    original: Request,
    options: { method?: string; search?: Record<string, string>; body?: unknown } = {},
  ): Promise<Response> {
    const url = new URL(config.baseUrl + authPath + endpoint.path);
    url.search = new URLSearchParams(options.search).toString();
    const headers = new Headers(original.headers);
    headers.delete("Content-Length");
    const response = await instance.handler(
      new Request(url, {
        method: options.method ?? endpoint.method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      }),
    );
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw toAppError(response, body);
    const answer = Response.json(endpoint.result.parse(body ?? {}));
    for (const cookie of response.headers.getSetCookie()) {
      answer.headers.append("Set-Cookie", cookie);
    }
    return answer;
  }

  /** Before anything is looked up: the answer is the same for an unknown address. */
  const countAttempt = (limit: "password" | "mail", input: Record<string, unknown>) =>
    request.countAttempt(database, limit, String(input.email));

  /** For somebody with the right password and an address that is not verified yet. */
  async function sendAnotherLink(input: Record<string, unknown>): Promise<void> {
    const isWithinLimit = await countAttempt("mail", input).then(
      () => true,
      () => false,
    );
    if (!isWithinLimit) return;
    await instance.api.sendVerificationEmail({ body: { email: String(input.email) } });
  }

  return {
    getSession,
    async answer(endpoint, input, original) {
      switch (endpoint) {
        case endpoints.signUp: {
          const { invitationToken, ...body } = input as { invitationToken?: string };
          const { email } = input as { email: string };
          const isAllowed =
            config.isSignUpOpen ||
            (invitationToken !== undefined &&
              (await request.isInvited(email, invitationToken)));
          if (!isAllowed) throw new AppError("SIGN_UP_CLOSED");
          await countAttempt("mail", input);
          return forward(endpoint, original, { body });
        }
        case endpoints.signIn:
          await countAttempt("password", input);
          return forward(endpoint, original, { body: input }).catch(async (error) => {
            if (isUnverified(error)) await sendAnotherLink(input);
            throw error;
          });
        case endpoints.sendVerificationEmail:
        case endpoints.requestPasswordReset:
          await countAttempt("mail", input);
          return forward(endpoint, original, { body: input });
        // The link opens a page, which posts the token: a mail scanner that follows links
        // verifies nothing, and the token is in no request log.
        case endpoints.verifyEmail:
          return forward(endpoint, original, {
            method: "GET",
            search: input as { token: string },
          });
        case endpoints.changePassword:
          return forward(endpoint, original, {
            body: { ...input, revokeOtherSessions: true },
          });
        // Better Auth's own list names every session by its secret token.
        case endpoints.listSessions: {
          const current = await requireSession(original.headers);
          return Response.json(await listSessions(database, current));
        }
        case endpoints.revokeSession: {
          const current = await requireSession(original.headers);
          await revokeSession(database, current.user, (input as { id: string }).id);
          return Response.json({});
        }
        default:
          return forward(
            endpoint,
            original,
            endpoint.method === "GET" ? {} : { body: input },
          );
      }
    },
    finishRedirect: (original) => instance.handler(original),
  };
}

function createInstance(request: AuthRequest) {
  const { config, database, logger } = request;
  // Only plain http://localhost cannot use the __Host- prefix in every browser (ARC-007 §2).
  const isLocal = config.mode === "local";
  const send =
    (kind: MailKind) => async (mail: { user: { id: string }; token?: string }) => {
      try {
        await queueMail(request, { kind, authUserId: mail.user.id, token: mail.token });
        await request.drainJobs();
      } catch (error) {
        logger.error({ event: "auth.mail.failed", ...describeError(error) });
      }
    };
  const disableSignUp = !config.isSignUpOpen;
  return betterAuth({
    appName: "Vulto",
    baseURL: config.baseUrl,
    basePath: authPath,
    secret: config.authSecret,
    trustedOrigins: [config.baseUrl],
    database: {
      db: database.unscoped<DB>(),
      type: "postgres",
      schemaName: "identity",
      transaction: true,
    },
    user: { modelName: "auth_user" },
    databaseHooks: {
      session: {
        create: { after: ({ userId }) => ensureUser(database, userId) },
      },
    },
    session: {
      modelName: "auth_session",
      additionalFields: {
        activeOrganizationId: { type: "string", required: false, input: false },
      },
      cookieCache: { enabled: false },
      // A fixed end: using a session does not make it last longer.
      expiresIn: 14 * day,
      disableSessionRefresh: true,
      freshAge: day,
    },
    account: { modelName: "auth_account", encryptOAuthTokens: true },
    verification: { modelName: "auth_verification", storeIdentifier: "hashed" },
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      minPasswordLength: endpoints.minPasswordLength,
      maxPasswordLength: endpoints.maxPasswordLength,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 30 * minute,
      sendResetPassword: send("reset-password"),
      onExistingUserSignUp: send("already-registered"),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false, // `answer` does, within the limit of the address.
      autoSignInAfterVerification: false,
      expiresIn: 60 * minute,
      sendVerificationEmail: send("verify-email"),
    },
    socialProviders: {
      ...(config.google ? { google: { ...config.google, disableSignUp } } : {}),
      ...(config.microsoft ? { microsoft: { ...config.microsoft, disableSignUp } } : {}),
    },
    plugins: [
      twoFactor({ schema: { twoFactor: { modelName: "auth_two_factor" } } }),
      passkey({
        rpID: new URL(config.baseUrl).hostname,
        rpName: "Vulto",
        origin: config.baseUrl,
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        schema: {
          passkey: {
            modelName: "auth_passkey",
            fields: { credentialID: "credentialId" },
          },
        },
      }),
    ],
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "auth_rate_limit",
      window: minute,
      max: 60,
      customRules: {
        "/sign-in/*": { window: minute, max: 10 },
        "/sign-up/*": { window: minute, max: 10 },
        "/change-password": { window: minute, max: 5 },
        "/request-password-reset": { window: minute, max: 5 },
        "/reset-password": { window: minute, max: 10 },
        "/send-verification-email": { window: minute, max: 5 },
        "/two-factor/*": { window: minute, max: 10 },
      },
    },
    advanced: {
      // Cloudflare sets this header itself and overwrites what a visitor sends.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      cookiePrefix: isLocal ? "vps" : "__Host-vps",
      useSecureCookies: false, // Its own prefix is __Secure-, which is weaker than __Host-.
      defaultCookieAttributes: {
        secure: !isLocal,
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
      database: { generateId: newUuid, validateSchema: false },
      backgroundTasks: { handler: request.background },
    },
    // Its messages can hold an email address, so only the place of an error is kept.
    logger: {
      level: "error",
      log: (_level, _message, ...details: unknown[]) => {
        const error = details.find((detail) => detail instanceof Error);
        logger.error({ event: "auth.error", ...(error ? describeError(error) : {}) });
      },
    },
    onAPIError: { errorURL: `${config.baseUrl}/sign-in` },
    telemetry: { enabled: false },
  });
}

const isUnverified = (error: unknown) =>
  error instanceof AppError && error.details.reason === "EMAIL_NOT_VERIFIED";

function toAppError(response: Response, body: unknown): AppError {
  const reason = (body as { code?: unknown } | null)?.code;
  if (response.status >= 500) return new AppError("INTERNAL");
  if (response.status === 429) {
    const seconds = Number(response.headers.get("X-Retry-After"));
    return new AppError("RATE_LIMITED", { retryAfterSeconds: seconds });
  }
  if (reason === "UNAUTHORIZED") return new AppError("UNAUTHENTICATED");
  return new AppError("AUTHENTICATION_FAILED", {
    reason: typeof reason === "string" ? reason : "UNKNOWN",
  });
}
