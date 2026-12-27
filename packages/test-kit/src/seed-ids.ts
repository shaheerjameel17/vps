// Ids that depend on a name only, so that the sample data is always the same.
import { createHash } from "node:crypto";

export const digest = (name: string) => createHash("sha256").update(name).digest();

/** A UUIDv7 with a fixed time, so that the ids sort like real ones and never change. */
export function idOf(name: string): string {
  const hex = digest(name).toString("hex");
  return `019b0000-0000-7${hex.slice(0, 3)}-8${hex.slice(3, 6)}-${hex.slice(6, 18)}`;
}

export function publicIdOf(name: string): string {
  const letters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  return Array.from(digest(`public ${name}`).subarray(0, 17), (byte) =>
    letters.charAt(byte % letters.length),
  ).join("");
}

/** The id and the public id of a record. */
export const recordOf = (name: string) => ({
  id: idOf(name),
  publicId: publicIdOf(name),
});
