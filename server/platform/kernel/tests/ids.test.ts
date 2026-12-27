import { publicId } from "@vps/contracts";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "../internal/idempotency";
import { newPublicId, newSecretToken, newUuid } from "../public";

describe("ADR-011 §3 identifiers", () => {
  it("makes public ids of 17 letters and digits, each value equally likely", () => {
    const ids = Array.from({ length: 20_000 }, newPublicId);
    expect(ids.every((id) => publicId("person").safeParse(id).success)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    const counts = new Map<string, number>();
    for (const letter of ids.join("")) counts.set(letter, (counts.get(letter) ?? 0) + 1);
    const expected = (ids.length * 17) / 62;
    expect(counts.size).toBe(62);
    for (const count of counts.values()) {
      expect(Math.abs(count - expected) / expected).toBeLessThan(0.1);
    }
    expect(17 * Math.log2(62)).toBeGreaterThan(96);
  });

  it("makes time-ordered UUIDv7 ids and 256-bit secrets", () => {
    const ids = Array.from({ length: 100 }, newUuid);
    expect(ids.every((id) => id[14] === "7")).toBe(true);
    expect(ids.toSorted()).toEqual(ids);
    expect(Buffer.from(newSecretToken(), "base64url")).toHaveLength(32);
  });
});

describe("DOM-010 §5 payload comparison", () => {
  it("ignores the order of keys and nothing else", () => {
    const text = canonicalJson({ a: 1, b: { c: [1, 2], d: null } });
    expect(canonicalJson({ b: { d: null, c: [1, 2] }, a: 1 })).toBe(text);
    expect(canonicalJson({ a: 1, b: { c: [2, 1], d: null } })).not.toBe(text);
  });
});
