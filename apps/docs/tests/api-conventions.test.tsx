// The API conventions page (Linear ENG-006 §19.7; PLT-84) lists every rule with an example and
// every shared type of @vps/ui, so it cannot fall behind packages/ui/src/types.ts.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApiConventionsPage, conventions, sharedTypes } from "../src/ApiConventions";

const typesSource = readFileSync(
  new URL("../../../packages/ui/src/types.ts", import.meta.url),
  "utf8",
);
const exportedTypes = [...typesSource.matchAll(/^export (?:type|interface) (\w+)/gm)].map(
  (match) => match[1],
);

describe("PLT-84 API conventions page", () => {
  it("has one row for each rule of ENG-006 §19.7, each with an example", () => {
    expect(conventions.map((convention) => convention.id)).toEqual([
      "own-types",
      "single-selection",
      "multiple-selection",
      "activation",
      "description",
      "dismiss",
      "pending",
      "person-and-label",
      "heading-level",
      "provider",
      "dates",
    ]);
    for (const convention of conventions) {
      expect(convention.example.trim(), convention.id).not.toBe("");
    }
  });

  it("lists exactly the shared types that @vps/ui exports from types.ts", () => {
    expect(sharedTypes.map((shared) => shared.name).sort()).toEqual(
      [...exportedTypes].sort(),
    );
  });

  it("renders every rule and every type", () => {
    const html = renderToStaticMarkup(<ApiConventionsPage />);
    expect(html).toContain("<h1");
    for (const convention of conventions) {
      expect(html).toContain(`data-convention="${convention.id}"`);
    }
    for (const shared of sharedTypes) {
      expect(html).toContain(`data-type="${shared.name}"`);
    }
  });
});
