import { describe, expect, it } from "vitest";
import {
  buildModel,
  camelName,
  cssName,
  dottedName,
  formatColor,
  renderCss,
  renderNumbersTs,
  renderTs,
  type Source,
} from "../scripts/tokens-lib.ts";

function fixture(): Source {
  return {
    primitives: { tokens: { "blue/600": "#2344B8", "blue/400": "#607FE1" } },
    semantic: {
      tokens: {
        "color/accent/default": {
          light: "{color.accent.default.light}",
          dark: "{color.accent.default.dark}",
        },
        "color/shadow/1": { light: "#0B1530@4", dark: "#0B1530@0" },
      },
    },
    product: {
      tokens: {
        "color/accent/default/light": "{blue.600}",
        "color/accent/default/dark": "{blue.400}",
      },
    },
    scale: {
      tokens: {
        "space/4": { type: "dimension", value: 4 },
        "elevation/1/y": { type: "dimension", value: 1 },
        "elevation/1/blur": { type: "dimension", value: 2 },
        "focus/width": { type: "dimension", value: 2 },
        "focus/offset": { type: "dimension", value: 2 },
      },
    },
    density: {
      defaultMode: "comfortable",
      tokens: { "size/control/md": { compact: 28, comfortable: 32 } },
    },
    type: { styles: {} },
    composites: {
      elevation: {
        "1": [
          { y: "{elevation.1.y}", blur: "{elevation.1.blur}", color: "{color.shadow.1}" },
        ],
      },
      focusRing: {
        width: "{focus.width}",
        offset: "{focus.offset}",
        color: "{color.accent.default}",
      },
    },
  };
}

describe("ENG-006 §2 naming", () => {
  it("hyphenates for CSS and dots for TypeScript", () => {
    expect(cssName("color/bg/surface")).toBe("--color-bg-surface");
    expect(cssName("space/4")).toBe("--space-4");
    expect(cssName("size/control/md")).toBe("--size-control-md");
    expect(dottedName("size/control/md")).toBe("size.control.md");
  });

  it("builds nested constants and a var() helper", () => {
    const ts = renderTs(buildModel(fixture()));
    expect(ts).toContain('"md": "var(--size-control-md)"');
    expect(ts).toContain("export function cssVar(name: TokenName)");
  });

  it("emits numeric TS constants for public numeric scale tokens and omits hidden ingredients (PLT-91 A-17)", () => {
    const source = fixture();
    source.scale.tokens["motion/hover-intent"] = { type: "duration", value: 200 };
    source.scale.tokens["z/popover"] = { type: "number", value: 200 };
    source.scale.tokens["motion/easing/standard"] = {
      type: "easing",
      value: "cubic-bezier(0.2, 0, 0, 1)",
    };

    expect(camelName("space/popover-gap")).toBe("spacePopoverGap");
    expect(camelName("motion/hover-intent")).toBe("motionHoverIntent");

    const numbersTs = renderNumbersTs(buildModel(source));
    expect(numbersTs).toContain("export const space4 = 4;");
    expect(numbersTs).toContain("export const motionHoverIntent = 200;");
    expect(numbersTs).toContain("export const zPopover = 200;");
    expect(numbersTs).not.toContain("motionEasingStandard");
    expect(numbersTs).not.toContain("elevation1Y");
    expect(numbersTs).not.toContain("elevation1Blur");
  });

  it("rejects two numeric tokens that collapse to one TS identifier", () => {
    const source = fixture();
    source.scale.tokens["space/popover-gap"] = { type: "dimension", value: 4 };
    source.scale.tokens["space/popoverGap"] = { type: "dimension", value: 8 };
    expect(() => renderNumbersTs(buildModel(source))).toThrow(/spacePopoverGap/);
  });
});

describe("alias flattening", () => {
  it("points a semantic role at the final primitive, through Product", () => {
    const css = renderCss(buildModel(fixture()));
    expect(css).toContain("--color-accent-default: var(--color-blue-600);");
    expect(css).toContain("--color-accent-default: var(--color-blue-400);");
    expect(css).not.toContain("--color-accent-default-light");
  });

  it("keeps composites pointing at the token they name", () => {
    const css = renderCss(buildModel(fixture()));
    expect(css).toContain(
      "--focus-ring: var(--focus-width) solid var(--color-accent-default);",
    );
    expect(css).toContain(
      "--elevation-1: 0px var(--elevation-1-y) var(--elevation-1-blur) var(--color-shadow-1);",
    );
  });

  it.each([
    ["an unknown reference", "{blue.999}", /Unknown reference/],
    ["a cycle", "{color.accent.default}", /Reference cycle/],
  ])("rejects %s", (_, value, message) => {
    const source = fixture();
    source.product.tokens["color/accent/default/light"] = value;
    expect(() => buildModel(source)).toThrow(message);
  });

  it("rejects a semantic token without a dark value", () => {
    const source = fixture();
    source.semantic.tokens["color/shadow/1"] = { light: "#0B1530@4" };
    expect(() => buildModel(source)).toThrow(/no dark value/);
  });

  it("rejects two tokens with one CSS name", () => {
    const source = fixture();
    source.scale.tokens["space-4"] = { type: "dimension", value: 4 };
    expect(() => buildModel(source)).toThrow(/--space-4/);
  });
});

describe("alpha formatting", () => {
  it("writes opacity as rgb(r g b / n%)", () => {
    expect(formatColor("#0B1530@32")).toBe("rgb(11 21 48 / 32%)");
    expect(formatColor("#0B1530@0")).toBe("rgb(11 21 48 / 0%)");
  });

  it("leaves an opaque colour as hex", () => {
    expect(formatColor("#2344B8")).toBe("#2344B8");
  });

  it.each(["#FFF", "blue", "#0B1530@101"])("rejects %s", (value) => {
    expect(() => formatColor(value)).toThrow();
  });
});
