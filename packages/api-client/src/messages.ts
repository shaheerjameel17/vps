import type { z } from "zod";

/** What the sign-in provider's own codes mean to a person. */
const signInReasons: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "The email address or the password is not right.",
  EMAIL_NOT_VERIFIED: "Confirm your email address first, with the link we sent you.",
  INVALID_PASSWORD: "The password is not right.",
  INVALID_CODE: "The code is not right. Use the newest one from your app.",
  INVALID_BACKUP_CODE: "The backup code is not right, or was used before.",
  INVALID_TWO_FACTOR_COOKIE: "This took too long. Sign in again.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Too many attempts. Sign in again.",
  ACCOUNT_TEMPORARILY_LOCKED: "Too many wrong codes. Wait a few minutes and try again.",
  INVALID_TOKEN: "This link was used before or has expired.",
  TOKEN_EXPIRED: "This link was used before or has expired.",
  SESSION_NOT_FRESH: "For your security, sign out and in again, and then repeat this.",
  PREVIOUSLY_REGISTERED: "This device already has a passkey for you.",
  PASSKEY_NOT_FOUND: "This passkey is not known here. Sign in with your password.",
};

export function signInMessage(reason: unknown): string {
  const known = typeof reason === "string" ? signInReasons[reason] : undefined;
  return known ?? "That did not work. Try again.";
}

/** How long a person has to wait, rounded up. */
export function limitMessage(seconds: unknown): string {
  const minutes = Math.ceil(Number(seconds) / 60);
  return minutes > 1
    ? `Too many attempts. Try again in ${minutes} minutes.`
    : "Too many attempts. Try again in a minute.";
}

/** One sentence for a problem with one field. */
export function fieldMessage(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "too_small":
      return issue.origin === "string" && Number(issue.minimum) > 1
        ? `Use at least ${issue.minimum} characters.`
        : "Fill this in.";
    case "too_big":
      return `Use at most ${issue.maximum} characters.`;
    case "invalid_type":
    case "invalid_value":
      return "Choose or fill in a value.";
    case "invalid_format":
      return issue.format === "email"
        ? "Enter an email address, such as name@example.com."
        : "This is not valid.";
    default:
      return issue.message;
  }
}
