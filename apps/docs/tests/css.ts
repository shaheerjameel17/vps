// Shared CSS reading and parsing helpers for docs unit tests (Linear PLT-116, audit A-28).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const uiComponentsDir = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);

const collapseWhitespace = (value: string): string =>
  value.replaceAll(/\s+/g, " ").trim();

/** Remove block comments from CSS or source text. */
export function stripCssComments(source: string): string {
  return source.replaceAll(/\/\*[\s\S]*?\*\//g, "");
}

/** Read a stylesheet under `packages/ui/src/components` with block comments stripped. */
export function readComponentCss(name: string): string {
  const filename = name.endsWith(".css") ? name : `${name}.css`;
  return stripCssComments(readFileSync(join(uiComponentsDir, filename), "utf8"));
}

/** Parse CSS declarations (`property: value;`) from a rule body. */
export function parseDeclarations(body: string): Array<[string, string]> {
  return [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
    name,
    collapseWhitespace(value),
  ]);
}

/** Parse non-at-rule CSS blocks (`selectors { body }`) from a stylesheet. */
export function parseRuleBlocks(
  css: string,
  options: { stripComments?: boolean; stripMedia?: boolean } = {},
): Array<{ selectors: string[]; body: string }> {
  let source = options.stripComments ? stripCssComments(css) : css;
  if (options.stripMedia) {
    source = source.replaceAll(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  }
  return [...source.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map(
    ([, selectors = "", body = ""]) => ({
      selectors: selectors.split(",").map(collapseWhitespace),
      body,
    }),
  );
}

/**
 * Return declarations from the first rule block whose selector list includes `selector`.
 * Throws if no matching rule exists.
 */
export function firstRuleDeclarations(
  css: string,
  selector: string,
  options: { stripComments?: boolean; stripMedia?: boolean } = {},
): Map<string, string> {
  const wanted = collapseWhitespace(selector);
  for (const block of parseRuleBlocks(css, options)) {
    if (block.selectors.includes(wanted)) {
      return new Map(parseDeclarations(block.body));
    }
  }
  throw new Error(`No rule for ${selector}`);
}

/** The CSS inside the first `@media` block with this query, such as `(forced-colors: active)`. */
export function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(`@media ${query} {`);
  if (start === -1) throw new Error(`No @media ${query}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") depth -= 1;
    if (depth === 0) return css.slice(open + 1, index);
  }
  throw new Error(`Unclosed @media ${query}`);
}

/**
 * Return merged declarations from every rule block whose selector list includes `selector`.
 * Later declarations overwrite earlier ones, matching cascade order within a stylesheet.
 * Throws if no matching rule exists.
 */
export function ruleDeclarations(
  css: string,
  selector: string,
  options: { stripComments?: boolean; stripMedia?: boolean } = {},
): Map<string, string> {
  const wanted = collapseWhitespace(selector);
  const merged = new Map<string, string>();
  for (const block of parseRuleBlocks(css, options)) {
    if (!block.selectors.includes(wanted)) continue;
    for (const [name, value] of parseDeclarations(block.body)) {
      merged.set(name, value);
    }
  }
  if (merged.size === 0) throw new Error(`No rule for ${selector}`);
  return merged;
}

/**
 * Return concatenated raw bodies of every rule block whose selector list includes `selector`.
 * Throws if no matching rule exists.
 */
export function ruleBodies(
  css: string,
  selector: string,
  options: { stripComments?: boolean; stripMedia?: boolean } = {},
): string {
  const wanted = collapseWhitespace(selector);
  const bodies = parseRuleBlocks(css, options)
    .filter((block) => block.selectors.includes(wanted))
    .map((block) => block.body);
  if (bodies.length === 0) throw new Error(`No rule for ${selector}`);
  return bodies.join("").replaceAll(/\s+/g, " ");
}
