// Proves that the browser run reports failures, and that it checks what it says it checks
// (Linear PLT-80; the jsdom runner has the same in story-tests/self-test.run.tsx).
import { describe, expect, it } from "vitest";
import {
  LowContrast,
  meta,
  PaintedPage,
  Passing,
  TaggedThrowingPlay,
  ThrowingPlay,
} from "../story-tests/fixtures";
import { runStory } from "../story-tests/run-story";
import { browserEnvironment, type KnownContrast } from "./contrast";

const light = { theme: "light", density: "comfortable" } as const;
const dark = { theme: "dark", density: "comfortable" } as const;
const browser = browserEnvironment(light, [])("Self-test");

describe("the browser story runner", () => {
  it("passes a sound story", async () => {
    await expect(
      runStory(meta, Passing, "Passing", light, browser),
    ).resolves.toMatchObject({ play: "ran" });
  });

  it("fails a story whose play function throws", async () => {
    await expect(
      runStory(meta, ThrowingPlay, "ThrowingPlay", light, browser),
    ).rejects.toThrow("deliberate play failure");
  });

  it("runs a play that the jsdom run skips", async () => {
    await expect(
      runStory(meta, TaggedThrowingPlay, "TaggedThrowingPlay", light, browser),
    ).rejects.toThrow("deliberate tagged play failure");
  });

  it("fails a story with a colour-contrast violation", async () => {
    await expect(
      runStory(meta, LowContrast, "LowContrast", light, browser),
    ).rejects.toThrow("color-contrast [light comfortable] #999999 on #ffffff 2.84:1");
  });

  it("passes a listed violation, and only in its own mode", async () => {
    const known: KnownContrast[] = [
      {
        story: "Self-test",
        mode: "light comfortable",
        pair: "#999999 on #ffffff 2.84:1",
        reason: "A fixture.",
      },
    ];
    const listed = browserEnvironment(light, known)("Self-test");
    await expect(
      runStory(meta, LowContrast, "LowContrast", light, listed),
    ).resolves.toMatchObject({ knownContrast: ["#999999 on #ffffff 2.84:1"] });

    const otherMode = browserEnvironment(dark, known)("Self-test");
    await expect(
      runStory(meta, LowContrast, "LowContrast", dark, otherMode),
    ).rejects.toThrow("color-contrast [dark comfortable]");

    // Once the colour is fixed, the entry has to go.
    await expect(runStory(meta, Passing, "Passing", light, listed)).rejects.toThrow(
      "no longer occurs",
    );
  });

  it("paints a dark story on a dark page, in the product's font", async () => {
    const environment = browserEnvironment(dark, [])("Self-test");
    await expect(
      runStory(meta, PaintedPage, "PaintedPage", dark, environment),
    ).resolves.toMatchObject({ play: "ran" });
  });
});
