// Reads the JSON source and returns the generated files. Writes nothing.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildModel,
  renderCss,
  renderNumbersTs,
  renderResolvedTs,
  renderTs,
  sourceFiles,
  type Source,
} from "./tokens-lib.ts";

export function readSource(directory: string): Source {
  const entries = sourceFiles.map((name) => [
    name,
    JSON.parse(readFileSync(join(directory, `${name}.json`), "utf8")),
  ]);
  // The shape is checked by use: buildModel throws on a bad or missing value.
  return Object.fromEntries(entries) as Source;
}

export function generate(source: Source): Record<string, string> {
  const model = buildModel(source);
  return {
    "tokens.css": renderCss(model),
    "tokens.ts": renderTs(model),
    "resolved.ts": renderResolvedTs(model),
    "numbers.ts": renderNumbersTs(model),
  };
}
