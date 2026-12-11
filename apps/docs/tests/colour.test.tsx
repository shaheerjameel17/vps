// The Colour page follows the token values with no manual edits (PLT-42). Changed
// values here are other tokens' values: nothing is typed by hand.
import { tokenNames } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { contrastPairs, contrastRatio } from "@vps/ui/internal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ColourPage } from "../src/Colour";
import { buildColourData, themeNames, type ThemeValues } from "../src/colour-data";

const real: ThemeValues = resolvedThemes;

/** A copy of the real values with some light tokens changed. */
function changed(light: Record<string, string>): ThemeValues {
  return { light: { ...real.light, ...light }, dark: { ...real.dark } };
}

const token = (name: string) => real.light[name] ?? "";

/** The markup of one contrast row. */
function rowMarkup(markup: string, pair: string): string {
  const from = markup.indexOf(`data-pair="${pair}"`);
  expect(from, pair).toBeGreaterThan(-1);
  return markup.slice(from, markup.indexOf("</tr>", from));
}

const render = (themes: ThemeValues) =>
  renderToStaticMarkup(<ColourPage themes={themes} />);

const textRow = (themes: ThemeValues) => {
  const row = buildColourData(themes).contrast.light.find(
    (r) => r.foreground === "text.muted" && r.background === "bg.surface",
  );
  if (!row) throw new Error("No text.muted on bg.surface row");
  return row;
};

describe("PLT-42 colour page data", () => {
  const data = buildColourData();

  it("shows every semantic colour token with both resolved values", () => {
    const shown = data.semantic.flatMap((group) => group.items);
    expect(shown.map((t) => t.name).sort()).toEqual(
      tokenNames.filter((name) => name.startsWith("color.")).sort(),
    );
    for (const item of shown) {
      expect([item.light, item.dark]).toEqual(
        themeNames.map((theme) => real[theme][item.name]),
      );
    }
  });

  it("shows every other colour as a primitive, except the product aliases", () => {
    const shown = data.primitives.flatMap((family) => family.items.map((i) => i.name));
    expect(data.primitives.map((family) => family.id).sort()).toEqual([
      "blue",
      "categorical",
      "gold",
      "green",
      "ink",
      "neutral",
      "orange",
      "red",
      "teal",
    ]);
    const semantic: readonly string[] = tokenNames;
    const rest = Object.keys(real.light).filter(
      (name) => name.startsWith("color.") && !shown.includes(name),
    );
    for (const name of rest) {
      expect(semantic).toContain(name.replace(/\.(light|dark)$/, ""));
    }
    expect(shown.filter((name) => semantic.includes(name))).toEqual([]);
  });

  it("has a row for every §8 pair in both themes", () => {
    for (const theme of themeNames) {
      const required = data.contrast[theme].filter((row) => row.result !== "exempt");
      expect(required).toHaveLength(contrastPairs.length);
    }
  });

  it("orders the Dark steps canvas to pressed", () => {
    expect(data.darkSteps.map((step) => step.name)).toEqual(
      ["canvas", "surface", "subtle", "hover", "pressed"].map((s) => `color.bg.${s}`),
    );
  });

  it("reads the brand blue from the tokens", () => {
    expect(data.accent.brand).toBe(token("color.accent.default"));
    expect(data.accent.brand).toBe(token("color.blue.600"));
  });
});

describe("PLT-42 changing a token changes the page without manual edits", () => {
  const next = token("color.text.primary");
  const modified = changed({ "color.text.muted": next });

  it("changes the swatch value and the ratio", () => {
    const before = textRow(real);
    const after = textRow(modified);
    expect(after.foregroundValue).toBe(next);
    expect(after.ratio).toBe(contrastRatio(next, token("color.bg.surface")));
    expect(after.ratio).not.toBe(before.ratio);
  });

  it("changes a primitive swatch", () => {
    const blue = buildColourData(changed({ "color.blue.600": next }))
      .primitives.flatMap((family) => family.items)
      .find((swatch) => swatch.name === "color.blue.600");
    expect(blue?.value).toBe(next);
  });

  it("renders the new value and ratio", () => {
    const pair = "light text.muted on bg.surface";
    const before = rowMarkup(render(real), pair);
    const after = rowMarkup(render(modified), pair);
    expect(before).toContain(`${textRow(real).ratio.toFixed(2)}:1`);
    expect(after).toContain(`${textRow(modified).ratio.toFixed(2)}:1`);
    expect(after).toContain(next);
    expect(after).not.toBe(before);
  });

  it("shows a failing pair as a fail, never hidden", () => {
    const failing = changed({ "color.text.muted": token("color.bg.surface") });
    expect(textRow(failing).result).toBe("fail");
    const markup = render(failing);
    expect(rowMarkup(markup, "light text.muted on bg.surface")).toContain("Fail");
    expect(markup).toContain("Failing pairs: light text.muted on bg.surface");
  });

  it("marks text.disabled exempt (§3.2)", () => {
    const markup = render(real);
    expect(rowMarkup(markup, "dark text.disabled on bg.surface")).toContain("Exempt");
  });

  it("leaves the real tokens as they were", () => {
    expect(token("color.text.muted")).not.toBe(next);
  });
});
