// What the component pages (PLT-59) show. The tokens a component uses are read from its
// stylesheet, so the "Tokens used" table cannot drift from the code.
import { tokenNames } from "@vps/ui";

const sheets = import.meta.glob(
  "../../../packages/ui/src/components/{*,internal/*}.css",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
) as Record<string, string>;

/** A component's stylesheet by name: "Button", "Tooltip" or "Keycap". */
export function stylesheetOf(component: string): string {
  const found = Object.entries(sheets).find(([path]) =>
    path.endsWith(`/${component}.css`),
  );
  if (!found) throw new Error(`No stylesheet for ${component}`);
  return found[1];
}

export interface TokenUse {
  /** The token, such as `color.bg.surface`. */
  name: string;
  /** The CSS custom property, such as `--color-bg-surface`. */
  property: string;
}

const customProperty = (name: string) => `--${name.replaceAll(".", "-")}`;

/** The tokens a stylesheet reads with `var(--…)`, in token-name order, once each. */
export function tokensUsedIn(...css: string[]): TokenUse[] {
  const referenced = new Set(
    css.flatMap((sheet) =>
      [...sheet.replaceAll(/\/\*[\s\S]*?\*\//g, "").matchAll(/var\((--[\w-]+)/g)].map(
        ([, property = ""]) => property,
      ),
    ),
  );
  return tokenNames
    .filter((name) => referenced.has(customProperty(name)))
    .map((name) => ({ name, property: customProperty(name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The token families of ENG-006 §2, so the table can group what a component reads. */
export function groupTokens(uses: TokenUse[]): Map<string, TokenUse[]> {
  const groups = new Map<string, TokenUse[]>();
  for (const use of uses) {
    const family = use.name.split(".")[0] ?? use.name;
    groups.set(family, [...(groups.get(family) ?? []), use]);
  }
  return groups;
}
