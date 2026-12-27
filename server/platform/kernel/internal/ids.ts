import { createHash, randomBytes } from "node:crypto";
import { uuidv7 } from "uuidv7";

export function newUuid(): string {
  return uuidv7();
}

const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const publicIdLength = 17;

/**
 * The id used in URLs (ADR-011 §3): letters and digits only, so that it survives a double
 * click and automatic links. 62^17 is 2^101 values.
 */
export function newPublicId(): string {
  let id = "";
  while (id.length < publicIdLength) {
    for (const byte of randomBytes(publicIdLength)) {
      // Bytes from 248 up would make the first letters more likely than the rest.
      if (byte < 248 && id.length < publicIdLength) id += alphabet[byte % 62];
    }
  }
  return id;
}

/** A single-use secret for a link: 256 random bits. Only its hash is ever stored. */
export function newSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
