// The Foundations pages of PLT-43 follow the token values with no manual edits.
// Changed values here are other tokens' values: nothing is typed by hand.
import { tokenNames } from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ThemeValues } from "../src/colour-data";
import { DensityPage } from "../src/Density";
import { ElevationPage } from "../src/Elevation";
import {
  buildDensityData,
  buildElevationData,
  buildMotionData,
  buildRadiusData,
  buildSpacingData,
  buildTypeData,
  type DensityValues,
  type Values,
} from "../src/foundation-data";
import { motionCss, MotionPage } from "../src/Motion";
import { RadiusPage } from "../src/Radius";
import { SpacingPage } from "../src/Spacing";
import { TypePage } from "../src/Type";

const real: Values = resolvedThemes.light;
const densities: DensityValues = resolvedDensities;

const token = (name: string) => {
  const value = real[name];
  if (value === undefined) throw new Error(`No value for ${name}`);
  return value;
};

/** A copy of the light values where one token takes another token's value. */
const swapped = (name: string, from: string): Values => ({
  ...real,
  [name]: token(from),
});

/** The markup from one marker to the end of its element's block. */
function slice(markup: string, marker: string, end: string): string {
  const from = markup.indexOf(marker);
  expect(from, marker).toBeGreaterThan(-1);
  return markup.slice(from, markup.indexOf(end, from));
}

const render = (page: ReactElement) => renderToStaticMarkup(page);

const named = (prefix: RegExp) => tokenNames.filter((name) => prefix.test(name)).sort();

describe("PLT-43 pages show every token", () => {
  it("shows every text style, including type.reading", () => {
    const shown = buildTypeData().map((style) => style.name);
    expect(shown.map((name) => `${name}.size`).sort()).toEqual(
      named(/^type\.[^.]+\.size$/),
    );
    expect(shown).toContain("type.reading");
  });

  it("shows the whole spacing scale and every radius", () => {
    expect(
      buildSpacingData()
        .map((t) => t.name)
        .sort(),
    ).toEqual(named(/^space\./));
    expect(
      buildRadiusData()
        .map((t) => t.name)
        .sort(),
    ).toEqual(named(/^radius\./));
  });

  it("shows elevation 1 to 3, every density token and all motion", () => {
    expect(buildElevationData().map((level) => level.name)).toEqual(
      named(/^elevation\.[1-9]$/),
    );
    expect(
      buildDensityData()
        .map((row) => row.name)
        .sort(),
    ).toEqual(Object.keys(densities.comfortable).sort());
    const motion = buildMotionData();
    expect([...motion.durations, ...motion.easings].map((t) => t.name).sort()).toEqual(
      named(/^motion\./),
    );
  });

  it("uses the mono family for type.mono only", () => {
    expect(
      buildTypeData()
        .filter((style) => style.mono)
        .map((style) => style.name),
    ).toEqual(["type.mono"]);
  });

  it("keeps Dark shadows transparent and Light ones visible (§5)", () => {
    for (const level of buildElevationData()) {
      expect(level.light.transparent, level.name).toBe(false);
      expect(level.dark.transparent, level.name).toBe(true);
      expect(level.dark.fill).not.toBe(level.dark.canvas);
    }
  });
});

describe("PLT-43 changing a token changes the page without manual edits", () => {
  it("type", () => {
    const values = swapped("type.reading.size", "type.title-lg.size");
    const row = (v: Values) =>
      slice(render(<TypePage values={v} />), 'data-token="type.reading"', "</li>");
    expect(
      buildTypeData(values).find((style) => style.name === "type.reading")?.size,
    ).toBe(token("type.title-lg.size"));
    expect(row(values)).toContain(token("type.title-lg.size"));
    expect(row(real)).not.toContain(token("type.title-lg.size"));
  });

  it("spacing", () => {
    const values = swapped("space.8", "space.64");
    const row = slice(
      render(<SpacingPage values={values} />),
      'data-token="space.8"',
      "</tr>",
    );
    expect(row).toContain(`>${token("space.64")}<`);
  });

  it("radius", () => {
    const values = swapped("radius.card", "radius.pill");
    const row = slice(
      render(<RadiusPage values={values} />),
      'data-token="radius.card"',
      "</li>",
    );
    expect(row).toContain(token("radius.pill"));
  });

  it("elevation", () => {
    const themes: ThemeValues = {
      light: resolvedThemes.light,
      dark: { ...resolvedThemes.dark, "elevation.2": token("elevation.2") },
    };
    const level = buildElevationData(themes).find((l) => l.name === "elevation.2");
    expect(level?.dark.shadow).toBe(token("elevation.2"));
    expect(level?.dark.transparent).toBe(false);
    const card = slice(
      render(<ElevationPage themes={themes} />),
      'data-level="dark elevation.2"',
      "</dl>",
    );
    expect(card).toContain(token("elevation.2"));
  });

  it("density", () => {
    const changed: DensityValues = {
      comfortable: densities.comfortable,
      compact: {
        ...densities.compact,
        "size.row.default": densities.comfortable["size.cell.week"] ?? "",
      },
    };
    const row = slice(
      render(<DensityPage densities={changed} />),
      'data-token="size.row.default"',
      "</tr>",
    );
    expect(row).toContain(densities.comfortable["size.cell.week"]);
  });

  it("motion", () => {
    const values = swapped("motion.fast", "motion.slow");
    const row = slice(
      render(<MotionPage values={values} />),
      'data-token="motion.fast"',
      "</tr>",
    );
    expect(row).toContain(token("motion.slow"));
  });

  it("follows a token that is added", () => {
    const added = buildSpacingData({ ...real, "space.new": token("space.2") }, [
      ...tokenNames,
      "space.new",
    ]);
    expect(added.map((t) => t.name)).toContain("space.new");
  });
});

describe("PLT-43 live examples and motion", () => {
  it("sizes the density examples with token variables", () => {
    const markup = render(<DensityPage />);
    for (const name of [
      "size.row.default",
      "size.row.group",
      "size.nav.item",
      "size.control.md",
    ]) {
      const element = slice(markup, `data-example="${name}"`, ">");
      expect(element).toContain(`height:var(--${name.replaceAll(".", "-")})`);
    }
  });

  it("declares movement only without a reduced-motion preference", () => {
    const css = motionCss(buildMotionData().easings);
    const [before = "", rest = ""] = css.split(
      "@media (prefers-reduced-motion: no-preference) {",
    );
    const [moving = "", still = ""] = rest.split(
      "@media (prefers-reduced-motion: reduce) {",
    );
    expect(moving).toContain("transition:");
    expect(moving).toContain("translateX");
    expect(`${before}${still}`).not.toMatch(/transition|transform|animation/);
  });

  it("has a demo for each easing", () => {
    const markup = render(<MotionPage />);
    for (const { name } of buildMotionData().easings) {
      expect(markup).toContain(`data-demo="${name}"`);
    }
  });
});
