// ENG-006 §5 theme and density switches (split from appearance.test.ts; PLT-116, A-45).
import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  initialAppearance,
  readAppearance,
} from "../.storybook/appearance";

describe("ENG-006 §5 theme and density switches", () => {
  it("starts Light and Comfortable", () => {
    expect(initialAppearance).toEqual({ theme: "light", density: "comfortable" });
    expect(readAppearance()).toEqual(initialAppearance);
  });

  it("accepts only known values", () => {
    expect(readAppearance({ theme: "dark", density: "compact" })).toEqual({
      theme: "dark",
      density: "compact",
    });
    expect(readAppearance({ theme: "neon", density: 3 })).toEqual(initialAppearance);
  });

  it("sets data-theme and data-density", () => {
    const element = { dataset: {} as Record<string, string> };
    applyAppearance(element as unknown as HTMLElement, {
      theme: "dark",
      density: "compact",
    });
    expect(element.dataset).toEqual({ theme: "dark", density: "compact" });
  });
});
