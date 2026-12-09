// The Icon wrapper and every registry export, rendered (Linear PLT-44).
import { Icon, iconNames, icons, tokenNames } from "@vps/ui";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

describe("PLT-44 icon registry renders", () => {
  it("renders every export as an svg", () => {
    for (const name of iconNames) {
      const markup = renderToStaticMarkup(<Icon icon={icons[name]} />);
      expect(markup, name).toMatch(/^<svg\b/);
    }
  });
});

describe("PLT-44 Icon wrapper", () => {
  const Inbox = icons.Inbox;
  const render = (props: Partial<Parameters<typeof Icon>[0]> = {}) =>
    renderToStaticMarkup(<Icon icon={Inbox} {...props} />);

  it("draws at size.icon.md, with icon.stroke and color.icon.default, by default", () => {
    const markup = render();
    expect(markup).toContain("width:var(--size-icon-md)");
    expect(markup).toContain("height:var(--size-icon-md)");
    expect(markup).toContain("stroke-width:var(--icon-stroke)");
    expect(markup).toContain("color:var(--color-icon-default)");
  });

  it("takes each size and colour token", () => {
    expect(render({ size: "sm" })).toContain("width:var(--size-icon-sm)");
    expect(render({ size: "lg" })).toContain("width:var(--size-icon-lg)");
    expect(render({ color: "muted" })).toContain("color:var(--color-icon-muted)");
    expect(render({ color: "inverse" })).toContain("color:var(--color-icon-inverse)");
  });

  it("is hidden from assistive technology unless it has a label", () => {
    expect(render()).toContain('aria-hidden="true"');
    const labelled = render({ label: "Inbox" });
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Inbox"');
    expect(labelled).not.toContain("aria-hidden");
  });

  it("uses only tokens that exist", () => {
    for (const name of ["icon.stroke", "size.icon.md", "color.icon.default"]) {
      expect(tokenNames).toContain(name);
    }
  });
});

describe("PLT-44 icon files use tokens only", () => {
  const sources = import.meta.glob("../../../packages/ui/src/icons/*.{ts,tsx}", {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;

  it("has no hand-written colour, size or stroke", () => {
    expect(Object.keys(sources).length).toBeGreaterThanOrEqual(5);
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
      expect(source, path).not.toMatch(/\d(px|rem|em)\b/);
      expect(source, path).not.toMatch(/\b(strokeWidth|width|height)\s*[:=]\s*[{"']?\d/);
    }
  });
});
