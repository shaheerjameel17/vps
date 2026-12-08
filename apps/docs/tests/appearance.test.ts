import { resolvedThemes } from "@vps/ui";
import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  initialAppearance,
  readAppearance,
} from "../.storybook/appearance";
import { themes } from "../.storybook/theme";

const sources = import.meta.glob(
  ["../.storybook/*.{ts,tsx,css}", "../src/**/*.{ts,tsx,css}", "../styles/*.css"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

describe("PLT-40 theme and density switches", () => {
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

describe("PLT-40 docs chrome uses tokens only", () => {
  it("builds each Storybook theme from the resolved constants", () => {
    for (const name of ["light", "dark"] as const) {
      expect(themes[name].base).toBe(name);
      expect(themes[name].appBg).toBe(resolvedThemes[name]["color.bg.canvas"]);
      expect(themes[name].colorSecondary).toBe(
        resolvedThemes[name]["color.accent.default"],
      );
    }
  });

  it("has no hand-written colour", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
    }
  });
});
