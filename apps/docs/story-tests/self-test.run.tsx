// Proves that the story runner reports failures: a runner that cannot fail proves nothing
// (Linear PLT-78).
import { describe, expect, it } from "vitest";
import {
  AxeViolation,
  FailingExpectation,
  meta,
  Passing,
  SkippedWithoutReason,
  ThrowingPlay,
} from "./fixtures";
import { runStory } from "./run-story";

const light = { theme: "light", density: "comfortable" } as const;

describe("the story runner", () => {
  it("passes a sound story and runs its play function", async () => {
    await expect(runStory(meta, Passing, "Passing", light)).resolves.toEqual({
      play: "ran",
    });
  });

  it("fails a story whose play function throws", async () => {
    await expect(runStory(meta, ThrowingPlay, "ThrowingPlay", light)).rejects.toThrow(
      "deliberate play failure",
    );
  });

  it("fails a story whose play function has a false expectation", async () => {
    await expect(
      runStory(meta, FailingExpectation, "FailingExpectation", light),
    ).rejects.toThrow("toHaveTextContent");
  });

  it("fails a story with an axe violation", async () => {
    await expect(runStory(meta, AxeViolation, "AxeViolation", light)).rejects.toThrow(
      "button-name",
    );
  });

  it("refuses a skip tag that gives no reason", async () => {
    await expect(
      runStory(meta, SkippedWithoutReason, "SkippedWithoutReason", light),
    ).rejects.toThrow("go together");
  });
});
