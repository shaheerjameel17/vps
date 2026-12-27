import type { auth } from "@vps/contracts";
import type { Session } from "../../kernel/public";

/** Signing in, behind one interface so that the provider can be replaced (ADR-008 §5). */
export interface AuthProvider {
  /** The session of the cookie, read from the database every time (ARC-007 §2). */
  getSession(headers: Headers): Promise<Session | null>;
  /** Answers one endpoint of the contracts. The input has been checked already. */
  answer(
    endpoint: auth.AuthEndpoint,
    input: Record<string, unknown>,
    request: Request,
  ): Promise<Response>;
  /** Where Google and Microsoft send the browser back to. */
  finishRedirect(request: Request): Promise<Response>;
}
