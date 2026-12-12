// The skeleton's stylesheet (Linear PLT-83; ENG-006 §1, §5, §8): row heights from the density
// token, and a shimmer that uses motion tokens and stops for reduced motion.
import { describe, expect, it } from "vitest";
import { readComponentCss as read } from "./css";

describe("ENG-006 §5, §8 skeleton rows", () => {
  const css = read("Skeleton.css");

  it("takes row heights from the density token, as the list row does, and the touch target", () => {
    expect(css).toMatch(
      /\.vps-skeleton-row \{[^}]*block-size: var\(--size-row-default\);/,
    );
    expect(css).toMatch(/pointer: coarse[\s\S]*block-size: var\(--size-touch\);/);
    expect(read("List.css")).toContain("var(--vps-row-block, var(--size-row-default))");
  });

  it("shimmers with a motion token, without a gradient, and is still under reduced motion", () => {
    expect(css).toMatch(/animation: vps-skeleton-pulse calc\(var\(--motion-slow\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none;/);
    expect(css).not.toContain("gradient");
  });
});
