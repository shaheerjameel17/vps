// The Foundations / Icons page of PLT-44: search, copy strings and token-driven data.
import { iconNames } from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Values } from "../src/foundation-data";
import {
  buildIconGalleryData,
  copyAction,
  copyImport,
  copyName,
  searchIcons,
} from "../src/icon-data";
import { IconsPage } from "../src/Icons";

const light: Values = resolvedThemes.light;
const comfortable: Values = resolvedDensities.comfortable;
const render = (props: Parameters<typeof IconsPage>[0] = {}) =>
  renderToStaticMarkup(<IconsPage {...props} />);

describe("PLT-44 search", () => {
  const names = ["ArrowRight", "ArrowLeft", "Inbox", "CircleCheck"];

  it("keeps every name for an empty or blank query", () => {
    expect(searchIcons(names, "")).toEqual(names);
    expect(searchIcons(names, "   ")).toEqual(names);
  });

  it("matches part of a name, ignoring case", () => {
    expect(searchIcons(names, "arrow")).toEqual(["ArrowRight", "ArrowLeft"]);
    expect(searchIcons(names, "INBOX")).toEqual(["Inbox"]);
    expect(searchIcons(names, "check")).toEqual(["CircleCheck"]);
  });

  it("matches however the name is spelled out", () => {
    expect(searchIcons(names, "arrow-right")).toEqual(["ArrowRight"]);
    expect(searchIcons(names, "arrow right")).toEqual(["ArrowRight"]);
    expect(searchIcons(names, "circle check")).toEqual(["CircleCheck"]);
  });

  it("returns nothing when no name matches", () => {
    expect(searchIcons(names, "zzz")).toEqual([]);
  });
});

describe("PLT-44 copy actions", () => {
  it("copies the name as written", () => {
    expect(copyName("ArrowRight")).toBe("ArrowRight");
    expect(copyAction("name", "ArrowRight").text).toBe("ArrowRight");
  });

  it("copies the import line from @vps/ui", () => {
    expect(copyImport("ArrowRight")).toBe('import { ArrowRight } from "@vps/ui";');
    expect(copyAction("import", "Inbox").text).toBe('import { Inbox } from "@vps/ui";');
  });

  it("announces what was copied", () => {
    expect(copyAction("name", "Inbox").announcement).toBe("Copied name for Inbox");
    expect(copyAction("import", "Inbox").announcement).toBe(
      "Copied import line for Inbox",
    );
  });
});

describe("PLT-44 gallery data", () => {
  it("offers exactly the icon size and icon colour tokens, smallest size first", () => {
    const data = buildIconGalleryData();
    expect(data.sizes.map((s) => s.name)).toEqual([
      "size.icon.sm",
      "size.icon.md",
      "size.icon.lg",
    ]);
    expect(data.colours.map((c) => c.name)).toEqual([
      "color.icon.default",
      "color.icon.muted",
      "color.icon.inverse",
    ]);
  });

  it("follows changed token values", () => {
    const sizes = { ...comfortable, "size.icon.md": comfortable["size.icon.lg"] ?? "" };
    const colours = {
      ...light,
      "color.icon.muted": light["color.icon.inverse"] ?? "",
    };
    const data = buildIconGalleryData("", colours, sizes);
    expect(data.sizes.find((s) => s.id === "md")?.value).toBe(
      comfortable["size.icon.lg"],
    );
    expect(data.colours.find((c) => c.id === "muted")?.value).toBe(
      light["color.icon.inverse"],
    );
    expect(buildIconGalleryData().sizes.find((s) => s.id === "md")?.value).not.toBe(
      comfortable["size.icon.lg"],
    );
  });

  it("lists every registry icon, and only the matches for a query", () => {
    expect(buildIconGalleryData().icons.map((i) => i.name)).toEqual(iconNames);
    const arrows = buildIconGalleryData("arrow");
    expect(arrows.total).toBe(iconNames.length);
    expect(arrows.icons.length).toBeGreaterThan(0);
    expect(arrows.icons.every((i) => /arrow/i.test(i.name))).toBe(true);
  });
});

describe("PLT-44 page", () => {
  it("shows every icon with its name and both copy actions", () => {
    const markup = render();
    for (const name of iconNames) {
      expect(markup).toContain(`data-icon="${name}"`);
      expect(markup).toContain(`aria-label="Copy name ${name}"`);
      expect(markup).toContain(`aria-label="Copy import ${name}"`);
    }
  });

  it("starts at size md and colour default, drawn with their tokens", () => {
    const markup = render();
    const checked = markup.match(/<input[^>]*checked[^>]*>/g)?.join(" ") ?? "";
    expect(checked).toContain('value="md"');
    expect(checked).toContain('value="default"');
    expect(checked).not.toContain('value="sm"');
    expect(markup).toContain("width:var(--size-icon-md)");
  });

  it("filters to a typed search and says how many match", () => {
    const markup = render({ initialQuery: "arrow" });
    expect(markup).toContain('data-icon="ArrowUp"');
    expect(markup).not.toContain('data-icon="Inbox"');
    expect(markup).toMatch(/\d+ of \d+ icons match “arrow”\./);
  });

  it("shows an empty state with a way out when nothing matches", () => {
    const markup = render({ initialQuery: "zzz" });
    expect(markup).toContain("No icon is named “zzz”");
    expect(markup).toContain("Clear search");
    expect(markup).not.toContain("data-icon=");
  });

  it("labels the search field", () => {
    const markup = render();
    expect(markup).toMatch(/<label[^>]*for="icon-search"[^>]*>Search icons<\/label>/);
    expect(markup).not.toContain("arrive with PLT-58");
  });

  it("follows changed token values on the page", () => {
    const sizes = { ...comfortable, "size.icon.md": "99px" };
    expect(render({ densityValues: sizes })).toContain("99px");
    expect(render()).not.toContain("99px");
  });

  it("shows size values but no colour values, which differ by theme", () => {
    const markup = render();
    expect(markup).toContain("14px");
    expect(markup).not.toContain(light["color.icon.default"]);
  });
});
