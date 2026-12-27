import { z } from "zod";

/** Every error the API can answer with (DOM-010 §6). A new code is added here first. */
export const errorCodes = {
  VALIDATION_FAILED: { status: 400, retryable: false },
  UNAUTHENTICATED: { status: 401, retryable: false },
  FORBIDDEN: { status: 403, retryable: false },
  /** The membership ended while the person was signed in (DOM-002 I-ID-4). */
  ACCESS_ENDED: { status: 403, retryable: false },
  ORIGIN_REFUSED: { status: 403, retryable: false },
  SIGN_UP_CLOSED: { status: 403, retryable: false },
  NOT_FOUND: { status: 404, retryable: false },
  VERSION_CONFLICT: { status: 409, retryable: false },
  IDEMPOTENCY_CONFLICT: { status: 409, retryable: false },
  /** The client believes another organization is active than the session does (PLT-162). */
  ORGANIZATION_MISMATCH: { status: 409, retryable: false },
  PAYLOAD_TOO_LARGE: { status: 413, retryable: false },
  LAST_OWNER: { status: 422, retryable: false },
  ALREADY_MEMBER: { status: 422, retryable: false },
  WORK_EMAIL_IN_USE: { status: 422, retryable: false },
  /** Another record of the same kind has this name. */
  NAME_IN_USE: { status: 422, retryable: false },
  /** Another client, or another project, has this code. */
  CODE_IN_USE: { status: 422, retryable: false },
  /** Something else starts on this date already, and one date has one answer (I-CAL-1). */
  EFFECTIVE_DATE_IN_USE: { status: 422, retryable: false },
  /** The record's status does not allow this step. `details.status` says what it is. */
  WRONG_STATUS: { status: 422, retryable: false },
  /** Whoever left comes back as a person first, and then as a member (DOM-002 §3). */
  PERSON_INACTIVE: { status: 422, retryable: false },
  /** A tentative project says how likely it is (I-PRJ-1). */
  PROBABILITY_REQUIRED: { status: 422, retryable: false },
  /** A client with work that is not closed cannot be archived (DOM-003 §2). */
  CLIENT_HAS_OPEN_PROJECTS: { status: 422, retryable: false },
  /** `details.days` lists the dates and minutes (DOM-007 §7). */
  OVERALLOCATION: { status: 422, retryable: false },
  /** There is not a minute to work in these dates (DOM-007 §4). */
  NO_CAPACITY_IN_RANGE: { status: 422, retryable: false },
  INVITATION_INVALID: { status: 422, retryable: false },
  INVITATION_EMAIL_MISMATCH: { status: 422, retryable: false },
  EMAIL_NOT_VERIFIED: { status: 422, retryable: false },
  /** The sign-in provider refused; `details.reason` carries its own code. */
  AUTHENTICATION_FAILED: { status: 400, retryable: false },
  RATE_LIMITED: { status: 429, retryable: true },
  INTERNAL: { status: 500, retryable: true },
} as const satisfies Record<string, { status: number; retryable: boolean }>;

export type ErrorCode = keyof typeof errorCodes;

export const errorCodeSchema = z.enum(Object.keys(errorCodes) as [ErrorCode]);

/** ARC-003 §7. */
export const errorEnvelopeSchema = z.strictObject({
  error: z.strictObject({
    code: errorCodeSchema,
    message: z.string(),
    details: z.record(z.string(), z.unknown()),
    retryable: z.boolean(),
  }),
});
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;
