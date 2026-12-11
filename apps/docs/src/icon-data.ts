// Everything the Foundations / Icons page shows, built from the registry and the token
// output (PLT-44). Pure, so a test can pass changed values and see the page follow.
import {
  iconNames,
  tokenNames,
  type IconColor,
  type IconName,
  type IconSize,
} from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import { iconSources } from "@vps/ui/internal";
import type { Token, Values } from "./foundation-data";

export interface IconChoice<Id extends string> extends Token {
  id: Id;
}

export interface IconEntry {
  name: IconName;
  source: string;
}

export interface IconGalleryData {
  sizes: IconChoice<IconSize>[];
  colours: IconChoice<IconColor>[];
  icons: IconEntry[];
  total: number;
  query: string;
}

export type CopyKind = "name" | "import";

/** Letters and digits only, lower case: "arrow-right", "Arrow Right" and "ArrowRight" match. */
const squash = (text: string) => text.toLowerCase().replaceAll(/[^a-z0-9]/g, "");

/** The names that contain the query. An empty query keeps every name. */
export function searchIcons<Name extends string>(
  names: readonly Name[],
  query: string,
): Name[] {
  const wanted = squash(query);
  return names.filter((name) => squash(name).includes(wanted));
}

export const copyName = (name: string) => name;

export const copyImport = (name: string) => `import { ${name} } from "@vps/ui";`;

export function copyAction(kind: CopyKind, name: string) {
  return {
    text: kind === "name" ? copyName(name) : copyImport(name),
    announcement: `Copied ${kind === "name" ? "name" : "import line"} for ${name}`,
  };
}

function read(values: Values, name: string): string {
  const found = values[name];
  if (found === undefined) throw new Error(`No value for "${name}"`);
  return found;
}

const choices = <Id extends string>(
  prefix: string,
  values: Values,
  names: readonly string[],
): IconChoice<Id>[] =>
  names
    .filter((name) => name.startsWith(prefix))
    .map((name) => ({
      id: name.slice(prefix.length) as Id,
      name,
      value: read(values, name),
    }));

export function buildIconGalleryData(
  query = "",
  colourValues: Values = resolvedThemes.light,
  sizeValues: Values = resolvedDensities.comfortable,
  names: readonly string[] = tokenNames,
): IconGalleryData {
  return {
    sizes: choices<IconSize>("size.icon.", sizeValues, names).sort(
      (a, b) => Number.parseFloat(a.value) - Number.parseFloat(b.value),
    ),
    colours: choices<IconColor>("color.icon.", colourValues, names),
    icons: searchIcons(iconNames, query).map((name) => ({
      name,
      source: iconSources[name],
    })),
    total: iconNames.length,
    query,
  };
}
