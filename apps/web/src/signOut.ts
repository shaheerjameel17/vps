import { signOut as endpoint, type ApiClient } from "@vps/api-client";
import { startOver } from "./navigation";

export async function signOut(client: ApiClient, next = "/sign-in"): Promise<void> {
  // Without an answer the session may still be there, so the page stays and says so.
  await client.auth(endpoint, {});
  startOver(next);
}
