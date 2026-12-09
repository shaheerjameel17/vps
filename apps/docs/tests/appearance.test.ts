import { resolvedThemes } from "@vps/ui";
import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  initialAppearance,
  readAppearance,
} from "../.storybook/appearance";
import { themes } from "../.storybook/theme";

const glyphSources = import.meta.glob("../../../packages/ui/src/glyphs/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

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

  // PLT-43. The pages only: the older Storybook chrome and token check still type
  // some pixel values.
  it("has no hand-written size, time, easing or font on the Foundations pages", () => {
    const pages = Object.entries(sources).filter(
      ([path]) => path.startsWith("../src/") && !path.includes("TokenCheck"),
    );
    expect(pages.length).toBeGreaterThan(10);
    for (const [path, source] of pages) {
      expect(source, path).not.toMatch(/\d(px|ms|rem|em|s)\b/);
      expect(source, path).not.toMatch(/cubic-bezier\(|["']Geist/);
      expect(source, path).not.toMatch(
        /\b(width|height|gap|padding\w*|margin\w*|borderRadius|fontSize|fontWeight|lineHeight|letterSpacing)\s*:\s*["'`]?-?(?![\d.]*%)[1-9]/i,
      );
    }
  });

  // PLT-44. The icon page and its data are scanned like every other page.
  it("scans the PLT-44 icon page and data", () => {
    for (const file of ["Icons.tsx", "Icons.stories.tsx", "icon-data.ts"]) {
      expect(Object.keys(sources), file).toContain(`../src/${file}`);
    }
  });

  // PLT-58. The glyph page data and the glyph components are scanned too.
  it("scans the PLT-58 glyph data and components", () => {
    expect(Object.keys(sources)).toContain("../src/glyph-data.ts");
    expect(Object.keys(glyphSources).length).toBeGreaterThanOrEqual(4);
  });

  it("has no hand-written colour, unit or stroke width in the glyph components", () => {
    for (const [path, source] of Object.entries(glyphSources)) {
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
      expect(source, path).not.toMatch(/\d(px|ms|rem|em)\b/);
      expect(source, path).not.toMatch(/stroke-?width\s*[=:]\s*["'{]?\s*[\d.]/i);
      expect(source, path).not.toMatch(/accent/);
    }
  });
});
