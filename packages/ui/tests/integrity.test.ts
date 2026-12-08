import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSource } from "../scripts/generate.ts";
import { buildRegistry, densities, resolve, themes } from "../scripts/tokens-lib.ts";
import { cssVar, tokenNames } from "../src/index";
import { cascade } from "./css.ts";

const source = readSource(join(import.meta.dirname, "../tokens"));

describe("ENG-006 §2 alias integrity", () => {
  it("resolves every reference in the source, with no cycle, in both themes", () => {
    const registry = buildRegistry(source);
    for (const theme of themes) {
      for (const key of registry.keys()) {
        expect(() => resolve(registry, key, theme), `${key} ${theme}`).not.toThrow();
      }
    }
  });

  it("gives every semantic token a light and a dark value", () => {
    for (const [name, modes] of Object.entries(source.semantic.tokens)) {
      expect(Object.keys(modes).sort(), name).toEqual(["dark", "light"]);
    }
  });

  it("leaves no unresolved var() in any theme and density", () => {
    for (const theme of themes) {
      for (const density of densities) {
        const { names, compute } = cascade({ theme, density });
        for (const name of names) {
          expect(compute(name), `${name} ${theme} ${density}`).not.toMatch(/var\(|[{}]/);
        }
      }
    }
  });

  it("exposes only names that the stylesheet declares, and no primitives", () => {
    const declared = new Set(cascade().names);
    for (const name of tokenNames) {
      expect(declared).toContain(cssVar(name).slice(4, -1));
    }
    expect(tokenNames).not.toContain("color.blue.600");
  });
});
