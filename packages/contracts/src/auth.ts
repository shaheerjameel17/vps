// Signing in (PLT-161). These run before any organization or permission exists, so they are not
// commands. The server answers only the endpoints listed here.
import { z } from "zod";
import { emailField, nameField } from "./fields";
import { signOutRequest } from "./requests";

export const minPasswordLength = 12;
export const maxPasswordLength = 128;

export type AuthEndpoint<
  Input extends z.ZodType = z.ZodType,
  Result extends z.ZodType = z.ZodType,
> = {
  method: "GET" | "POST";
  /** Below /v1/auth. */
  path: string;
  input: Input;
  /** Everything else the provider answers is dropped: a session token never leaves in a body. */
  result: Result;
};

const newPassword = z.string().min(minPasswordLength).max(maxPasswordLength);
const password = z.string().min(1).max(maxPasswordLength);
const nothing = z.strictObject({});
const done = z.object({});
/** What the browser's own passkey functions take and give. */
const webAuthn = z.record(z.string(), z.unknown());

function post<Input extends z.ZodType, Result extends z.ZodType>(
  path: string,
  input: Input,
  result: Result,
): AuthEndpoint<Input, Result> {
  return { method: "POST", path, input, result };
}
function get<Result extends z.ZodType>(
  path: string,
  result: Result,
): AuthEndpoint<typeof nothing, Result> {
  return { method: "GET", path, input: nothing, result };
}

/** The answer does not say whether the address was known. */
export const signUp = post(
  "/sign-up/email",
  z.strictObject({
    name: nameField,
    email: emailField,
    password: newPassword,
    /** Needed where sign-up is closed. */
    invitationToken: z.string().max(100).optional(),
  }),
  done,
);
export const signIn = post(
  "/sign-in/email",
  z.strictObject({ email: emailField, password }),
  /** True when a two-factor code is still needed. */
  z.object({ twoFactorRedirect: z.boolean().default(false) }),
);
export const signOut = post(signOutRequest.path, nothing, done);

/** Sends the link again. */
export const sendVerificationEmail = post(
  "/send-verification-email",
  z.strictObject({ email: emailField }),
  done,
);
export const verifyEmail = post(
  "/verify-email",
  z.strictObject({ token: z.string().max(2000) }),
  done,
);
export const requestPasswordReset = post(
  "/request-password-reset",
  z.strictObject({ email: emailField }),
  done,
);
export const resetPassword = post(
  "/reset-password",
  z.strictObject({ token: z.string().max(200), newPassword }),
  done,
);
/** Ends every other session. */
export const changePassword = post(
  "/change-password",
  z.strictObject({ currentPassword: password, newPassword }),
  done,
);

const code = z.strictObject({ code: z.string().trim().min(6).max(20) });
export const enableTwoFactor = post(
  "/two-factor/enable",
  z.strictObject({ password }),
  z.object({ totpURI: z.string(), backupCodes: z.array(z.string()) }),
);
/** Confirms the authenticator app, or finishes a sign-in. */
export const verifyTotp = post("/two-factor/verify-totp", code, done);
export const verifyBackupCode = post("/two-factor/verify-backup-code", code, done);
export const disableTwoFactor = post(
  "/two-factor/disable",
  z.strictObject({ password }),
  done,
);
export const newBackupCodes = post(
  "/two-factor/generate-backup-codes",
  z.strictObject({ password }),
  z.object({ backupCodes: z.array(z.string()) }),
);

export const passkeyRegistrationOptions = get(
  "/passkey/generate-register-options",
  webAuthn,
);
export const registerPasskey = post(
  "/passkey/verify-registration",
  z.strictObject({ name: nameField, response: webAuthn }),
  z.object({ id: z.string() }),
);
export const passkeySignInOptions = get(
  "/passkey/generate-authenticate-options",
  webAuthn,
);
export const signInWithPasskey = post(
  "/passkey/verify-authentication",
  z.strictObject({ response: webAuthn }),
  done,
);
export const listPasskeys = get(
  "/passkey/list-user-passkeys",
  z.array(
    z.object({ id: z.string(), name: z.string().nullable(), createdAt: z.string() }),
  ),
);
export const deletePasskey = post(
  "/passkey/delete-passkey",
  z.strictObject({ id: z.uuid() }),
  done,
);

export const listSessions = get(
  "/list-sessions",
  z.array(
    z.object({
      id: z.string(),
      createdAt: z.string(),
      expiresAt: z.string(),
      userAgent: z.string().nullable(),
      isCurrent: z.boolean(),
    }),
  ),
);
export const revokeSession = post(
  "/revoke-session",
  z.strictObject({ id: z.uuid() }),
  done,
);
export const revokeOtherSessions = post("/revoke-other-sessions", nothing, done);

/** Google and Microsoft: only where they are configured. Answers with the address to go to. */
export const signInWithProvider = post(
  "/sign-in/social",
  z.strictObject({ provider: z.enum(["google", "microsoft"]) }),
  z.object({ url: z.string() }),
);
