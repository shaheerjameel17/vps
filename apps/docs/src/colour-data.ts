// Everything the Colour page shows, built from the token output (PLT-42). Pure, so a
// test can pass changed values and see the page follow them.
import { tokenNames, type ThemeName } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { contrastPairs, contrastRatio, exemptContrastPairs } from "@vps/ui/internal";

export type ThemeValues = Record<ThemeName, Readonly<Record<string, string>>>;

export const themeNames: readonly ThemeName[] = ["light", "dark"];

export interface Swatch {
  name: string;
  value: string;
}

export interface Group<Item> {
  id: string;
  items: Item[];
}

export interface SemanticColour {
  name: string;
  light: string;
  dark: string;
}

export interface ContrastRow {
  foreground: string;
  background: string;
  foregroundValue: string;
  backgroundValue: string;
  ratio: number;
  /** Absent for an exempt pair. */
  minimum?: number;
  result: "pass" | "fail" | "exempt";
}

export interface ColourData {
  primitives: Group<Swatch>[];
  semantic: Group<SemanticColour>[];
  contrast: Record<ThemeName, ContrastRow[]>;
  darkSteps: Swatch[];
  accent: {
    brand: string;
    uses: { use: string; tokens: SemanticColour[] }[];
  };
}

// The order of ENG-006 §3.2, §3.3 and §22.4. A category not listed here is still shown, last.
const categoryOrder = [
  "bg",
  "text",
  "icon",
  "border",
  "focus",
  "shadow",
  "accent",
  "status",
  "data",
  "avatar",
];

// The order of ENG-006 §2.
const familyOrder = [
  "neutral",
  "ink",
  "blue",
  "teal",
  "orange",
  "red",
  "green",
  "gold",
  "categorical",
];

// ENG-006 §13.3, as narrowed by §16.
const accentUses = [
  {
    use: "The single primary action in a view",
    tokens: ["color.accent.default", "color.accent.on"],
  },
  { use: "Focus", tokens: ["color.focus.ring"] },
  { use: "Links", tokens: ["color.text.link"] },
  {
    use: "Selection",
    tokens: ["color.bg.selected", "color.border.selected"],
  },
];

const darkStepNames = ["canvas", "surface", "subtle", "hover", "pressed"];

const naturally = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

function grouped<Item>(items: Item[], idOf: (item: Item) => string): Group<Item>[] {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const id = idOf(item);
    groups.set(id, [...(groups.get(id) ?? []), item]);
  }
  return [...groups].map(([id, members]) => ({ id, items: members }));
}

export function buildColourData(
  themes: ThemeValues = resolvedThemes,
  names: readonly string[] = tokenNames,
): ColourData {
  const value = (theme: ThemeName, name: string): string => {
    const found = themes[theme][name];
    if (found === undefined) throw new Error(`No ${theme} value for "${name}"`);
    return found;
  };
  const semanticColour = (name: string): SemanticColour => ({
    name,
    light: value("light", name),
    dark: value("dark", name),
  });

  const semanticNames = names.filter((name) => name.startsWith("color."));
  const isSemantic = new Set(semanticNames);
  // A product token is a semantic role plus a theme, such as `color.text.link.dark`.
  const isProduct = (name: string) => isSemantic.has(name.replace(/\.(light|dark)$/, ""));
  const primitiveNames = Object.keys(themes.light)
    .filter((name) => name.startsWith("color.") && !isSemantic.has(name))
    .filter((name) => !isProduct(name))
    .sort(naturally);

  const category = (name: string) => name.split(".")[1] ?? name;
  // Sorts groups into the listed order; an unlisted one goes last, never missing.
  const byOrder =
    (order: string[]) =>
    <Item>(a: Group<Item>, b: Group<Item>) => {
      const rank = ({ id }: Group<Item>) =>
        order.includes(id) ? order.indexOf(id) : order.length;
      return rank(a) - rank(b);
    };

  const contrastRows = (theme: ThemeName): ContrastRow[] => {
    const row = (foreground: string, background: string, minimum?: number) => {
      const foregroundValue = value(theme, `color.${foreground}`);
      const backgroundValue = value(theme, `color.${background}`);
      const ratio = contrastRatio(foregroundValue, backgroundValue);
      const result: ContrastRow["result"] =
        minimum === undefined ? "exempt" : ratio >= minimum ? "pass" : "fail";
      return {
        foreground,
        background,
        foregroundValue,
        backgroundValue,
        ratio,
        minimum,
        result,
      };
    };
    return [
      ...contrastPairs.map((p) => row(p.foreground, p.background, p.minimum)),
      ...exemptContrastPairs.map((p) => row(p.foreground, p.background)),
    ];
  };

  return {
    primitives: grouped(
      primitiveNames.map((name) => ({ name, value: value("light", name) })),
      (swatch) => category(swatch.name),
    ).sort(byOrder(familyOrder)),
    semantic: grouped(semanticNames.map(semanticColour), (token) =>
      category(token.name),
    ).sort(byOrder(categoryOrder)),
    contrast: { light: contrastRows("light"), dark: contrastRows("dark") },
    darkSteps: darkStepNames.map((step) => ({
      name: `color.bg.${step}`,
      value: value("dark", `color.bg.${step}`),
    })),
    accent: {
      brand: value("light", "color.accent.default"),
      uses: accentUses.map(({ use, tokens }) => ({
        use,
        tokens: tokens.map(semanticColour),
      })),
    },
  };
}
