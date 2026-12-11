// Turns the JSON in ../tokens into CSS and TypeScript (ENG-006 §2, §17).
// Pure functions only; build-tokens.ts does the file work.

export const themes = ["light", "dark"] as const;
export const densities = ["compact", "comfortable"] as const;
export type Theme = (typeof themes)[number];
export type Density = (typeof densities)[number];

type ScaleType = "dimension" | "number" | "duration" | "easing" | "fontFamily";

export interface TypeStyle {
  family: string;
  size: string | number;
  lineHeight: string | number;
  weight: string | number;
  tabularFigures: boolean;
}

export interface ShadowLayer {
  y: string;
  blur: string;
  color: string;
}

export interface Source {
  primitives: { tokens: Record<string, string> };
  semantic: { tokens: Record<string, Partial<Record<Theme, string>>> };
  product: { tokens: Record<string, string> };
  scale: { tokens: Record<string, { type: ScaleType; value: string | number }> };
  density: {
    defaultMode: Density;
    tokens: Record<string, Partial<Record<Density, number>>>;
  };
  type: { styles: Record<string, TypeStyle> };
  composites: {
    elevation: Record<string, ShadowLayer[]>;
    focusRing: { width: string; offset: string; color: string };
  };
}

export const sourceFiles = [
  "primitives",
  "semantic",
  "product",
  "scale",
  "density",
  "type",
  "composites",
] as const satisfies readonly (keyof Source)[];

// ---------------------------------------------------------------- formatting

/** `--color-bg-surface` for `color/bg/surface` (ENG-006 §2). */
export function cssName(name: string): string {
  return `--${name.replaceAll("/", "-")}`;
}

/** `color.bg.surface` for `color/bg/surface` (ENG-006 §2). */
export function dottedName(name: string): string {
  return name.replaceAll("/", ".");
}

/** `spacePopoverGap` for `space/popover-gap`. */
export function camelName(name: string): string {
  return name
    .split(/[/-]/)
    .map((part, index) =>
      index === 0 ? part : `${part.charAt(0).toUpperCase()}${part.slice(1)}`,
    )
    .join("");
}

/** Primitives are all colours, so their output names sit under `color/`. */
export function primitiveName(name: string): string {
  return `color/${name}`;
}

/** `#RRGGBB` stays; `#RRGGBB@N` becomes `rgb(r g b / N%)`. */
export function formatColor(literal: string): string {
  const match = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})(?:@(\d{1,3}))?$/i.exec(
    literal,
  );
  if (!match) throw new Error(`Not a colour: "${literal}"`);
  const [, r = "", g = "", b = "", alpha] = match;
  if (alpha === undefined) return literal.toUpperCase();
  if (Number(alpha) > 100) throw new Error(`Opacity above 100: "${literal}"`);
  const channels = [r, g, b].map((hex) => Number.parseInt(hex, 16)).join(" ");
  return `rgb(${channels} / ${alpha}%)`;
}

function formatScale(type: ScaleType, value: string | number): string {
  switch (type) {
    case "dimension":
      return `${value}px`;
    case "duration":
      return `${value}ms`;
    case "fontFamily":
      return `"${value}"`;
    case "number":
    case "easing":
      return `${value}`;
  }
}

// ---------------------------------------------------------------- references

interface Entry {
  /** Output name, slash-separated. */
  name: string;
  layer: "primitives" | "semantic" | "product" | "scale";
  /** The reference or formatted literal for a theme. */
  raw(theme: Theme): { ref: string } | { literal: string };
}

const referencePattern = /^\{([^{}]+)\}$/;

/** `{neutral.100}` gives `neutral/100`; anything else gives undefined. */
export function referenceTarget(value: string | number): string | undefined {
  return typeof value === "string"
    ? referencePattern.exec(value)?.[1]?.replaceAll(".", "/")
    : undefined;
}

function colorValue(value: string): { ref: string } | { literal: string } {
  const ref = referenceTarget(value);
  return ref === undefined ? { literal: formatColor(value) } : { ref };
}

export type Registry = Map<string, Entry>;

/** Every referenceable token, keyed by the name a reference uses. */
export function buildRegistry(source: Source): Registry {
  const registry: Registry = new Map();
  const add = (key: string, entry: Entry) => {
    if (registry.has(key)) throw new Error(`Token defined twice: "${key}"`);
    registry.set(key, entry);
  };

  for (const [key, value] of Object.entries(source.primitives.tokens)) {
    const literal = formatColor(value);
    add(key, {
      name: primitiveName(key),
      layer: "primitives",
      raw: () => ({ literal }),
    });
  }
  for (const [key, value] of Object.entries(source.product.tokens)) {
    add(key, { name: key, layer: "product", raw: () => colorValue(value) });
  }
  for (const [key, modes] of Object.entries(source.semantic.tokens)) {
    add(key, {
      name: key,
      layer: "semantic",
      raw: (theme) => {
        const value = modes[theme];
        if (value === undefined) throw new Error(`"${key}" has no ${theme} value`);
        return colorValue(value);
      },
    });
  }
  for (const [key, token] of Object.entries(source.scale.tokens)) {
    add(key, {
      name: key,
      layer: "scale",
      raw: () => ({ literal: formatScale(token.type, token.value) }),
    });
  }
  return registry;
}

/** Follows a reference to its end. Throws on an unknown name or a cycle. */
export function resolve(
  registry: Registry,
  key: string,
  theme: Theme,
): { entry: Entry; value: string } {
  const seen: string[] = [];
  let current = key;
  for (;;) {
    if (seen.includes(current)) {
      throw new Error(`Reference cycle: ${[...seen, current].join(" -> ")}`);
    }
    seen.push(current);
    const entry = registry.get(current);
    if (!entry) {
      throw new Error(`Unknown reference: ${seen.join(" -> ")}`);
    }
    const raw = entry.raw(theme);
    if ("literal" in raw) return { entry, value: raw.literal };
    current = raw.ref;
  }
}

// ------------------------------------------------------------------- outputs

export interface Declaration {
  /** Output name, slash-separated. */
  name: string;
  /** What the CSS file declares: a literal or a `var()` expression. */
  css: string;
  /** The value with every reference followed. */
  resolved: string;
  /** Numeric value for dimension (px), duration (ms) and unitless number tokens. */
  numeric?: number;
}

export interface NumericToken {
  /** Output name, slash-separated. */
  name: string;
  /** Numeric value in its token unit (px, ms, or unitless). */
  value: number;
}

export interface Model {
  /** Same in every theme and density. Primitives first. */
  constant: Declaration[];
  theme: Record<Theme, Declaration[]>;
  density: Record<Density, Declaration[]>;
  defaultDensity: Density;
  /** Product tokens: flattened into the semantic roles, so not in the CSS. */
  product: Record<Theme, Declaration[]>;
  /** Names components may use (ENG-006 §2: no primitives, no ingredients). */
  publicNames: string[];
  /** Theme- and density-invariant numeric public tokens (px, ms, unitless). */
  numbers: NumericToken[];
}

/** A `var()` pointing at the referenced token, with its value. */
function variable(registry: Registry, key: string, theme: Theme) {
  const { value } = resolve(registry, key, theme);
  const name = registry.get(key)?.name ?? key;
  return { css: `var(${cssName(name)})`, resolved: value };
}

function semanticDeclaration(registry: Registry, key: string, theme: Theme): Declaration {
  const { entry, value } = resolve(registry, key, theme);
  // A chain that ends in a primitive points at it; a literal is written out.
  const css = entry.layer === "primitives" ? `var(${cssName(entry.name)})` : value;
  return { name: key, css, resolved: value };
}

function typeDeclarations(registry: Registry, source: Source): Declaration[] {
  const declarations: Declaration[] = [];
  for (const [style, definition] of Object.entries(source.type.styles)) {
    const properties = [
      ["family", definition.family, ""],
      ["size", definition.size, "px"],
      ["line-height", definition.lineHeight, "px"],
      ["weight", definition.weight, ""],
    ] as const;
    for (const [property, value, unit] of properties) {
      const name = `type/${style}/${property}`;
      const target = referenceTarget(value);
      // The Scale layer already declares this one under the same name.
      if (target === name) continue;
      if (target === undefined) {
        const numeric = typeof value === "number" ? value : undefined;
        declarations.push(
          numeric === undefined
            ? { name, css: `${value}${unit}`, resolved: `${value}${unit}` }
            : { name, css: `${value}${unit}`, resolved: `${value}${unit}`, numeric },
        );
      } else {
        const scaleValue = source.scale.tokens[target]?.value;
        const numeric = typeof scaleValue === "number" ? scaleValue : undefined;
        declarations.push(
          numeric === undefined
            ? { name, ...variable(registry, target, "light") }
            : { name, ...variable(registry, target, "light"), numeric },
        );
      }
    }
    const figures = definition.tabularFigures ? "tabular-nums" : "normal";
    declarations.push({
      name: `type/${style}/variant-numeric`,
      css: figures,
      resolved: figures,
    });
  }
  return declarations;
}

// Declared once per theme: a custom property computes its var() references where it
// is declared, so a nested data-theme would otherwise keep the outer colours.
function compositeDeclarations(
  registry: Registry,
  source: Source,
  theme: Theme,
): Declaration[] {
  const part = (value: string) => {
    const target = referenceTarget(value);
    if (target === undefined) throw new Error(`Composite needs a reference: "${value}"`);
    return variable(registry, target, theme);
  };

  const elevation = Object.entries(source.composites.elevation).map(
    ([level, layers]): Declaration => {
      const parts = layers.map((layer) => [
        part(layer.y),
        part(layer.blur),
        part(layer.color),
      ]);
      const join = (key: "css" | "resolved") =>
        parts.map((layer) => `0px ${layer.map((p) => p[key]).join(" ")}`).join(", ") ||
        "none";
      return { name: `elevation/${level}`, css: join("css"), resolved: join("resolved") };
    },
  );

  const { width, offset, color } = source.composites.focusRing;
  const ring = { width: part(width), color: part(color) };
  return [
    ...elevation,
    {
      name: "focus/ring",
      css: `${ring.width.css} solid ${ring.color.css}`,
      resolved: `${ring.width.resolved} solid ${ring.color.resolved}`,
    },
    { name: "focus/ring-offset", ...part(offset) },
  ];
}

export function buildModel(source: Source): Model {
  const registry = buildRegistry(source);

  const primitives = Object.keys(source.primitives.tokens).map((key): Declaration => {
    const { value } = resolve(registry, key, "light");
    return { name: primitiveName(key), css: value, resolved: value };
  });
  const scale = Object.entries(source.scale.tokens).map(([key, token]): Declaration => {
    const { value } = resolve(registry, key, "light");
    const numeric = typeof token.value === "number" ? token.value : undefined;
    return numeric === undefined
      ? { name: key, css: value, resolved: value }
      : { name: key, css: value, resolved: value, numeric };
  });
  const type = typeDeclarations(registry, source);
  const semantic = (theme: Theme) =>
    Object.keys(source.semantic.tokens).map((key) =>
      semanticDeclaration(registry, key, theme),
    );
  const composites = (theme: Theme) => compositeDeclarations(registry, source, theme);
  const density = (mode: Density) =>
    Object.entries(source.density.tokens).map(([name, modes]): Declaration => {
      const value = modes[mode];
      if (value === undefined) throw new Error(`"${name}" has no ${mode} value`);
      return { name, css: `${value}px`, resolved: `${value}px` };
    });
  const product = (theme: Theme) =>
    Object.keys(source.product.tokens).map((key) =>
      semanticDeclaration(registry, key, theme),
    );

  const model: Model = {
    constant: [...primitives, ...scale, ...type],
    theme: {
      light: [...semantic("light"), ...composites("light")],
      dark: [...semantic("dark"), ...composites("dark")],
    },
    density: { compact: density("compact"), comfortable: density("comfortable") },
    defaultDensity: source.density.defaultMode,
    product: { light: product("light"), dark: product("dark") },
    publicNames: [],
    numbers: [],
  };

  const emitted = [
    ...model.constant,
    ...model.theme.light,
    ...model.density.comfortable,
  ].map((declaration) => declaration.name);
  const cssNames = new Set<string>();
  for (const name of emitted) {
    if (cssNames.has(cssName(name))) {
      throw new Error(`Two tokens would be named ${cssName(name)}`);
    }
    cssNames.add(cssName(name));
  }

  const hidden = new Set(primitives.map((declaration) => declaration.name));
  for (const layers of Object.values(source.composites.elevation)) {
    for (const layer of layers) {
      for (const value of [layer.y, layer.blur]) {
        const target = referenceTarget(value);
        if (target) hidden.add(target);
      }
    }
  }
  model.publicNames = emitted.filter((name) => !hidden.has(name));
  model.numbers = model.constant
    .filter(
      (declaration): declaration is Declaration & { numeric: number } =>
        !hidden.has(declaration.name) && declaration.numeric !== undefined,
    )
    .map((declaration) => ({ name: declaration.name, value: declaration.numeric }));
  return model;
}

const header = "GENERATED, do not edit. Source: packages/ui/tokens (PLT-39, ENG-006).";

export function renderCss(model: Model): string {
  const block = (selectors: string[], declarations: Declaration[]) =>
    [
      "/* prettier-ignore */",
      `${selectors.join(",\n")} {`,
      ...declarations.map((d) => `  ${cssName(d.name)}: ${d.css};`),
      "}",
    ].join("\n");
  const densityBlock = (mode: Density) => {
    const attribute = `[data-density="${mode}"]`;
    const selectors = mode === model.defaultDensity ? [":root", attribute] : [attribute];
    return block(selectors, model.density[mode]);
  };
  const otherDensities = densities.filter((mode) => mode !== model.defaultDensity);

  // Order matters: the selectors have equal specificity, so overrides come last.
  return `${[
    `/* ${header} */`,
    block([":root"], model.constant),
    block([":root", '[data-theme="light"]'], model.theme.light),
    block(['[data-theme="dark"]'], model.theme.dark),
    densityBlock(model.defaultDensity),
    ...otherDensities.map(densityBlock),
  ].join("\n\n")}\n`;
}

type Tree = { [segment: string]: Tree | string };

function nest(names: string[]): Tree {
  const root: Tree = {};
  for (const name of names) {
    const segments = name.split("/");
    const leaf = segments.pop() ?? name;
    let node = root;
    for (const segment of segments) {
      const next = (node[segment] ??= {});
      if (typeof next === "string") {
        throw new Error(`"${name}" is nested under another token`);
      }
      node = next;
    }
    if (leaf in node) throw new Error(`"${name}" is also a group of tokens`);
    node[leaf] = `var(${cssName(name)})`;
  }
  return root;
}

export function renderTs(model: Model): string {
  const constant = (name: string, value: unknown) =>
    `// prettier-ignore\nexport const ${name} = ${JSON.stringify(value, null, 2)} as const;`;

  const tree = nest(model.publicNames);
  const groups = Object.keys(tree);
  const union = (values: readonly string[]) =>
    values.map((value) => JSON.stringify(value)).join(" | ");
  const groupType = (group: string) =>
    `export type ${group.charAt(0).toUpperCase()}${group.slice(1)}TokenName = ` +
    `Extract<TokenName, \`${group}.\${string}\`>;`;

  return `${[
    `// ${header}`,
    "// Values are CSS variable references, so they follow the theme and density.",
  ].join("\n")}

${groups.map((group) => constant(group, tree[group])).join("\n\n")}

${constant("tokenNames", model.publicNames.map(dottedName))}

export type TokenName = (typeof tokenNames)[number];
${groups.map(groupType).join("\n")}
export type ThemeName = ${union(themes)};
export type DensityName = ${union(densities)};

${constant("defaultDensity", model.defaultDensity)}

/** \`cssVar("color.bg.surface")\` is \`var(--color-bg-surface)\`. */
export function cssVar(name: TokenName): \`var(--\${string})\` {
  return \`var(--\${name.replaceAll(".", "-")})\`;
}
`;
}

export function renderResolvedTs(model: Model): string {
  const constant = (name: string, value: unknown) =>
    `// prettier-ignore\nexport const ${name} = ${JSON.stringify(value, null, 2)} as const;`;
  const map = (declarations: Declaration[]) =>
    Object.fromEntries(declarations.map((d) => [dottedName(d.name), d.resolved]));
  const resolvedTheme = (theme: Theme) =>
    map([...model.constant, ...model.product[theme], ...model.theme[theme]]);

  return `// ${header}
// Resolved values, for documentation and tests (@vps/ui/internal). Components use tokens.ts.

${constant("resolvedThemes", { light: resolvedTheme("light"), dark: resolvedTheme("dark") })}

${constant("resolvedDensities", {
  compact: map(model.density.compact),
  comfortable: map(model.density.comfortable),
})}
`;
}

export function renderNumbersTs(model: Model): string {
  const seen = new Set<string>();
  const lines = model.numbers.map(({ name, value }) => {
    const identifier = camelName(name);
    if (seen.has(identifier)) {
      throw new Error(`Two numeric tokens would be named ${identifier}`);
    }
    seen.add(identifier);
    return `export const ${identifier} = ${value};`;
  });
  return `${[
    `// ${header}`,
    "// Numeric values (px, ms and unitless) for components that pass numbers to JS APIs.",
    "// Import individual constants so bundlers inline them without pulling resolvedThemes.",
    "",
    ...lines,
  ].join("\n")}\n`;
}
