// What the app shell needs before any page is open. Without schemas, so that the first load
// does not carry Zod (ARC-008 §3). The definitions in tenancy.ts and auth.ts are built on these.

/** Request and response headers with a meaning of their own. */
export const headers = {
  idempotencyKey: "Idempotency-Key",
  /** The organization the client believes is active (PLT-162). */
  organization: "X-Vps-Organization",
  /** Changes when the person's roles or status change, so the client can clear its cache. */
  membershipVersion: "X-Vps-Membership-Version",
  requestId: "X-Request-Id",
} as const;

export const meRequest = { key: "me", path: "/v1/me", scope: "user" } as const;

export const switchOrganizationRequest = {
  name: "tenancy.switchOrganization",
  scope: "user",
} as const;

export const signOutRequest = { method: "POST", path: "/sign-out" } as const;
