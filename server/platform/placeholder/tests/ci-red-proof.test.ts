import { describe, expect, it } from "vitest";

// Temporary: proves that a failing test turns the "ci" check red (PLT-7).
// Reverted by the next commit.
describe("PLT-7 red proof", () => {
  it("fails on purpose", () => {
    expect(1).toBe(2);
  });
});
