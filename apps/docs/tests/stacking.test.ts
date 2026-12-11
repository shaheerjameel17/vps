// The overlay stacking order (Linear PLT-81): one scale of z tokens, used by every
// component that stacks, and no number typed anywhere else.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolvedThemes } from "@vps/ui/internal";
import { describe, expect, it } from "vitest";

const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const read = (name: string) => readFileSync(join(componentsDirectory, name), "utf8");
const files = readdirSync(componentsDirectory);
const withoutComments = (css: string) => css.replaceAll(/\/\*[\s\S]*?\*\//g, "");

/** Every z-index declaration of a stylesheet, as written. */
const declared = (css: string) =>
  [...withoutComments(css).matchAll(/z-index\s*:\s*([^;}]+)/gi)].map(([, value = ""]) =>
    value.trim(),
  );
const token = /^var\(--z-[\w-]+\)( !important)?$/;

/** From the page up. Each layer is above all those before it. */
const layers = [
  "base",
  "raised",
  "sticky",
  "sticky-corner",
  "panel",
  "modal",
  "popover",
  "toast",
  "tooltip",
] as const;

describe("PLT-81 overlay stacking", () => {
  it("rejects a raw value and accepts a token", () => {
    expect(declared(".a { z-index: 2; }").every((value) => token.test(value))).toBe(
      false,
    );
    expect(declared(".a { z-index: calc(var(--z-modal) + 1) }")[0]).not.toMatch(token);
    expect(declared(".a { z-index: var(--z-modal); }")[0]).toMatch(token);
  });

  it("has no raw z-index in component stylesheets", () => {
    const sheets = files.filter((name) => name.endsWith(".css"));
    const all = sheets.flatMap((name) =>
      declared(read(name)).map((value) => ({ name, value })),
    );
    expect(all.length).toBeGreaterThanOrEqual(10);
    for (const { name, value } of all) expect(value, name).toMatch(token);
  });

  it("sets no z-index from component code", () => {
    for (const name of files.filter((file) => /\.tsx?$/.test(file))) {
      expect(read(name), name).not.toMatch(/\bzIndex\b/);
    }
  });

  it("orders the layers, with no two alike", () => {
    const values = layers.map((layer) => Number(resolvedThemes.light[`z.${layer}`]));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(new Set(values).size).toBe(layers.length);
  });

  it.each([
    ["Popover.css", "var(--z-popover) !important"],
    ["Tooltip.css", "var(--z-tooltip) !important"],
    ["Dialog.css", "var(--z-modal)"],
    ["CommandPalette.css", "var(--z-modal)"],
    ["PeekPanel.css", "var(--z-panel)"],
    ["Toast.css", "var(--z-toast)"],
  ])("%s takes its layer", (name, value) => {
    expect(declared(read(name))).toEqual([value]);
  });
});
