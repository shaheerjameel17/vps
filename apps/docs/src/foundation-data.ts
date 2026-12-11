// Everything the Type, Spacing, Radius, Elevation, Density and Motion pages show,
// built from the token output (PLT-43). Pure, so a test can pass changed values and
// see the pages follow them.
import { tokenNames, type DensityName, type ThemeName } from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import type { ThemeValues } from "./colour-data";

export type Values = Readonly<Record<string, string>>;
export type DensityValues = Record<DensityName, Values>;

export interface Token {
  name: string;
  value: string;
}

export interface TextStyle {
  name: string;
  family: string;
  size: string;
  lineHeight: string;
  weight: string;
  /** Only the styles with a tracking token have one. */
  sectionTracking?: string;
  tabular: boolean;
  mono: boolean;
}

export interface ElevationSample {
  fill: string;
  border: string;
  canvas: string;
  shadow: string;
  /** Every shadow layer has no opacity, so the fill and border carry the edge. */
  transparent: boolean;
}

export interface ElevationLevel {
  name: string;
  fillToken: string;
  borderToken: string;
  light: ElevationSample;
  dark: ElevationSample;
}

export interface DensityRow {
  name: string;
  comfortable: string;
  compact: string;
}

export interface MotionData {
  durations: Token[];
  easings: Token[];
}

// The order of ENG-006 §4, with §15.2's reading style after body. A style not listed
// here is still shown, last.
const styleOrder = [
  "display",
  "title-lg",
  "title",
  "subtitle",
  "body",
  "body-strong",
  "reading",
  "label",
  "meta",
  "caption",
  "mono",
  "numeric",
];

// Controls, then rows, then navigation. A token not listed is still shown, last.
const densityOrder = [
  "size.control.sm",
  "size.control.md",
  "size.control.lg",
  "size.row.default",
  "size.row.group",
  "size.row.dense",
  "size.nav.item",
];

function read(values: Values, name: string): string {
  const found = values[name];
  if (found === undefined) throw new Error(`No value for "${name}"`);
  return found;
}

const unquoted = (value: string) => value.replaceAll('"', "");

const rankIn = (order: string[]) => (id: string) =>
  order.includes(id) ? order.indexOf(id) : order.length;

const tokensMatching = (
  pattern: RegExp,
  values: Values,
  names: readonly string[],
): Token[] =>
  names
    .filter((name) => pattern.test(name))
    .map((name) => ({ name, value: read(values, name) }));

export function buildTypeData(
  values: Values = resolvedThemes.light,
  names: readonly string[] = tokenNames,
): TextStyle[] {
  const rank = rankIn(styleOrder);
  return names
    .flatMap((name) => /^type\.([^.]+)\.size$/.exec(name)?.[1] ?? [])
    .sort((a, b) => rank(a) - rank(b))
    .map((id) => {
      const part = (key: string) => read(values, `type.${id}.${key}`);
      const family = part("family");
      return {
        name: `type.${id}`,
        family: unquoted(family),
        size: part("size"),
        lineHeight: part("line-height"),
        weight: part("weight"),
        sectionTracking: values[`type.${id}.section-tracking`],
        tabular: part("variant-numeric") === "tabular-nums",
        mono: family === read(values, "type.family.mono"),
      };
    });
}

export function buildSpacingData(
  values: Values = resolvedThemes.light,
  names: readonly string[] = tokenNames,
): Token[] {
  return tokensMatching(/^space\./, values, names).sort(
    (a, b) => Number.parseFloat(a.value) - Number.parseFloat(b.value),
  );
}

export function buildRadiusData(
  values: Values = resolvedThemes.light,
  names: readonly string[] = tokenNames,
): Token[] {
  return tokensMatching(/^radius\./, values, names);
}

const transparentShadow = (shadow: string) =>
  [...shadow.matchAll(/\/ ([\d.]+)%/g)].every(([, alpha]) => Number(alpha) === 0);

export function buildElevationData(
  themes: ThemeValues = resolvedThemes,
  names: readonly string[] = tokenNames,
): ElevationLevel[] {
  const borderToken = "color.border.default";
  // Level 0 is flat, so it has nothing to show.
  return names
    .filter((name) => /^elevation\.[1-9]$/.test(name))
    .map((name) => {
      // Raised panels sit on the surface; menus and dialogs on the overlay (§14).
      const fillToken = name === "elevation.1" ? "color.bg.surface" : "color.bg.overlay";
      const sample = (theme: ThemeName): ElevationSample => {
        const shadow = read(themes[theme], name);
        return {
          fill: read(themes[theme], fillToken),
          border: read(themes[theme], borderToken),
          canvas: read(themes[theme], "color.bg.canvas"),
          shadow,
          transparent: transparentShadow(shadow),
        };
      };
      return {
        name,
        fillToken,
        borderToken,
        light: sample("light"),
        dark: sample("dark"),
      };
    });
}

export function buildDensityData(
  densities: DensityValues = resolvedDensities,
): DensityRow[] {
  const rank = rankIn(densityOrder);
  return Object.keys(densities.comfortable)
    .sort((a, b) => rank(a) - rank(b))
    .map((name) => ({
      name,
      comfortable: read(densities.comfortable, name),
      compact: read(densities.compact, name),
    }));
}

export function buildMotionData(
  values: Values = resolvedThemes.light,
  names: readonly string[] = tokenNames,
): MotionData {
  return {
    durations: tokensMatching(/^motion\.[^.]+$/, values, names),
    easings: tokensMatching(/^motion\.easing\./, values, names),
  };
}
