// The icon registry (Linear PLT-44). Rendering is tested in apps/docs, which has react-dom.
import * as lucide from "lucide-react";
import { describe, expect, it } from "vitest";
import { iconSources } from "../src/icons/sources";
import { iconNames, icons } from "../src/index";

describe("PLT-44 icon registry", () => {
  it("has no duplicate name and no two names for one icon", () => {
    expect(new Set(iconNames).size).toBe(iconNames.length);
    expect(new Set(Object.values(icons)).size).toBe(iconNames.length);
  });

  it("takes every icon from Lucide, by the name Lucide gives it", () => {
    for (const name of iconNames) {
      expect(icons[name], name).toBe((lucide as Record<string, unknown>)[name]);
    }
  });

  it("names a source for every icon and no other", () => {
    expect(Object.keys(iconSources).sort()).toEqual([...iconNames].sort());
  });

  it("is sorted by name", () => {
    expect([...iconNames]).toEqual([...iconNames].sort((a, b) => a.localeCompare(b)));
  });
});
