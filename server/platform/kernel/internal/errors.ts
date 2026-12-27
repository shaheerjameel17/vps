import { errorCodes, type ErrorCode, type ErrorEnvelope } from "@vps/contracts";
import { z } from "zod";

const defaultMessages: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "Some values are missing or not valid.",
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "You do not have permission to do this.",
  ACCESS_ENDED: "You no longer have access to this organization.",
  ORIGIN_REFUSED: "This request did not come from the app.",
  SIGN_UP_CLOSED: "An invitation is needed to sign up.",
  NOT_FOUND: "Not found.",
  VERSION_CONFLICT: "Somebody else changed this in the meantime.",
  IDEMPOTENCY_CONFLICT: "This request key was used for a different request.",
  ORGANIZATION_MISMATCH: "Another organization is active now. Reload to continue.",
  PAYLOAD_TOO_LARGE: "The request is too large.",
  LAST_OWNER: "An organization needs at least one active Owner.",
  ALREADY_MEMBER: "This person is already a member.",
  WORK_EMAIL_IN_USE: "Another person already has this work email.",
  NAME_IN_USE: "This name is in use. Choose another one.",
  CODE_IN_USE: "This code is in use. Choose another one.",
  EFFECTIVE_DATE_IN_USE: "Something else starts on this date already.",
  WRONG_STATUS: "This is not possible in the current status.",
  PERSON_INACTIVE:
    "This person has left. Make them active first: invite them again to do that.",
  PROBABILITY_REQUIRED: "Say how likely this project is.",
  CLIENT_HAS_OPEN_PROJECTS: "Complete or cancel the projects of this client first.",
  OVERALLOCATION: "This person would have more work than time.",
  NO_CAPACITY_IN_RANGE: "There is no working time in these dates.",
  INVITATION_INVALID: "This invitation was used, withdrawn or has expired.",
  INVITATION_EMAIL_MISMATCH: "This invitation was sent to another email address.",
  EMAIL_NOT_VERIFIED: "Verify your email address first.",
  AUTHENTICATION_FAILED: "Signing in did not work.",
  RATE_LIMITED: "Too many attempts. Wait a moment and try again.",
  INTERNAL: "Something went wrong on our side.",
};

/** An expected failure, which the caller sees as it is. Anything else becomes INTERNAL. */
export class AppError extends Error {
  override name = "AppError";
  readonly code: ErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: ErrorCode, details: Record<string, unknown> = {}) {
    super(defaultMessages[code]);
    this.code = code;
    this.details = details;
  }
}

/** ARC-003 §7. An unexpected error is reported without any of its own text. */
export function toErrorResponse(error: unknown): { status: number; body: ErrorEnvelope } {
  const known = error instanceof AppError ? error : new AppError("INTERNAL");
  const { status, retryable } = errorCodes[known.code];
  const { code, message, details } = known;
  return { status, body: { error: { code, message, details, retryable } } };
}

/** Parses a request, and refuses it with the place and reason of every problem. */
export function parseInput<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
): z.output<Schema> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new AppError("VALIDATION_FAILED", {
    issues: parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  });
}

/** True when PostgreSQL refused a write because of this constraint. */
export function violates(error: unknown, constraint: string): boolean {
  return (
    error instanceof Error &&
    "constraint" in error &&
    (error as { constraint?: unknown }).constraint === constraint
  );
}
