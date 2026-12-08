// Reads the generated stylesheet the way a browser would apply it to one element.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Density, Theme } from "../scripts/tokens-lib.ts";

const css = readFileSync(
  join(import.meta.dirname, "../src/tokens/generated/tokens.css"),
  "utf8",
);

export const blocks = [
  ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
].map(([, selectors = "", body = ""]) => ({
  selectors: selectors.split(",").map((selector) => selector.trim()),
  declarations: [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(
    ([, name = "", value = ""]) => [name, value] as const,
  ),
}));

/**
 * The custom properties of an element with these attributes. Every selector used has
 * the same specificity, so file order decides.
 */
export function cascade(attributes: { theme?: Theme; density?: Density } = {}) {
  const matching = new Set([
    ":root",
    `[data-theme="${attributes.theme}"]`,
    `[data-density="${attributes.density}"]`,
  ]);
  const properties = new Map(
    blocks
      .filter((block) => block.selectors.some((selector) => matching.has(selector)))
      .flatMap((block) => block.declarations),
  );
  const compute = (name: string, seen: string[] = []): string => {
    const value = properties.get(name);
    if (value === undefined)
      throw new Error(`Undefined: ${[...seen, name].join(" -> ")}`);
    if (seen.includes(name)) throw new Error(`Cycle: ${[...seen, name].join(" -> ")}`);
    return value.replace(/var\((--[\w-]+)\)/g, (_, next: string) =>
      compute(next, [...seen, name]),
    );
  };
  return { names: [...properties.keys()], compute };
}
