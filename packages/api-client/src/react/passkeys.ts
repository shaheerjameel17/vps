import { auth } from "@vps/contracts";
import type { ApiClient } from "../client";

type CreationOptions = Parameters<
  typeof PublicKeyCredential.parseCreationOptionsFromJSON
>[0];
type RequestOptions = Parameters<
  typeof PublicKeyCredential.parseRequestOptionsFromJSON
>[0];

export const hasPasskeys = () =>
  typeof PublicKeyCredential === "function" &&
  "parseCreationOptionsFromJSON" in PublicKeyCredential;

export async function addPasskey(client: ApiClient, name: string): Promise<void> {
  const options = await client.auth(auth.passkeyRegistrationOptions, {});
  const credential = await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
      options as unknown as CreationOptions,
    ),
  });
  await client.auth(auth.registerPasskey, { name, response: toJson(credential) });
}

export async function signInWithPasskey(client: ApiClient): Promise<void> {
  const options = await client.auth(auth.passkeySignInOptions, {});
  const credential = await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
      options as unknown as RequestOptions,
    ),
  });
  await client.auth(auth.signInWithPasskey, { response: toJson(credential) });
}

function toJson(credential: Credential | null): Record<string, unknown> {
  if (!(credential instanceof PublicKeyCredential)) {
    throw new DOMException("No passkey was chosen.", "NotAllowedError");
  }
  return { ...credential.toJSON() };
}
