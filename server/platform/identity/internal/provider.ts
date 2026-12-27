import type { Session } from "../../kernel/public";

/** What the rest of the product knows about signing in (ADR-008 §3). */
export interface AuthProvider {
  /** The live session behind a request's cookie, read from the database every time. */
  getSession(headers: Headers): Promise<Session | null>;
  /** Answers a request below `/v1/auth/`. */
  handle(request: Request): Promise<Response>;
}
