// The minimum text size of Linear ENG-006 §4 is 11 px. Avatar initials are the one exemption
// (PLT-79): a mark sized with its circle, in `size.avatar-initials.*`. This test keeps the
// exemption that narrow: no other text token goes below the floor, no stylesheet sizes text
// any other way, and nothing but the avatar uses the exempt tokens.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cascade } from "./css.ts";

const floor = 11;
const tokens = cascade();
const components = join(import.meta.dirname, "../src/components");
const stylesheets = readdirSync(components)
  .filter((name) => name.endsWith(".css"))
  .map((name) => ({
    name,
    css: readFileSync(join(components, name), "utf8").replaceAll(/\/\*[\s\S]*?\*\//g, ""),
  }));

describe("ENG-006 §4 minimum text size", () => {
  const textSizes = tokens.names.filter((name) => /^--type-[\w-]+-size$/.test(name));

  it("finds the type styles", () => {
    expect(textSizes).toContain("--type-caption-size");
    expect(textSizes.length).toBeGreaterThanOrEqual(12);
  });

  it.each(textSizes)("%s is at least 11 px", (name) => {
    expect(Number.parseFloat(tokens.compute(name))).toBeGreaterThanOrEqual(floor);
  });

  it("exempts the avatar initials sizes, which are today's", () => {
    expect(
      ["xs", "sm", "md", "lg"].map((size) =>
        tokens.compute(`--size-avatar-initials-${size}`),
      ),
    ).toEqual(["8px", "8px", "9.6px", "12.8px"]);
  });

  it("sizes text from a type token everywhere but the avatar", () => {
    for (const { name, css } of stylesheets) {
      // A `font` shorthand would set a size this test does not read.
      expect(css, name).not.toMatch(/(?<![\w-])font:(?!\s*inherit)/);
      for (const [, value = ""] of css.matchAll(/(?<![\w-])font-size:\s*([^;]+);/g)) {
        const exempt =
          name === "Avatar.css" && value.includes("var(--vps-avatar-initials-size)");
        if (!exempt && value !== "inherit") {
          expect(value, name).toMatch(/^var\(--type-[\w-]+-size\)$/);
        }
      }
    }
  });

  it("uses the exempt tokens in the avatar only", () => {
    for (const { name, css } of stylesheets) {
      if (name !== "Avatar.css") {
        expect(css, name).not.toMatch(/avatar-initials/);
      }
    }
    // Inside the avatar they feed one property, which only sets the initials' font size.
    const avatar = stylesheets.find(({ name }) => name === "Avatar.css")?.css ?? "";
    for (const [, property] of avatar.matchAll(
      /([\w-]+):[^;{]*var\(--size-avatar-initials-/g,
    )) {
      expect(property).toBe("--vps-avatar-initials-size");
    }
  });
});
