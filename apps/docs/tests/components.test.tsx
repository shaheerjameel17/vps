// The Button, Icon button, Tooltip and Keycap of PLT-59. Stylesheets are read as text
// and checked rule by rule, because a browser would apply exactly these rules; markup
// comes from the server renderer. Press, focus and Escape behaviour belong to React
// Aria (ADR-013 §4); the stories' play functions walk through it in a browser.
import {
  Button,
  buttonSizes,
  buttonVariants,
  detectPlatform,
  IconButton,
  Keycap,
  ListFilter,
  parseShortcut,
  Plus,
  shortcutName,
  tooltipCloseDelay,
  tooltipOpenDelay,
  TooltipContent,
} from "@vps/ui";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// Vitest returns an empty string for a stylesheet imported as text, so read the file.
const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);

const sheet = (name: string): string =>
  readFileSync(join(componentsDirectory, `${name}.css`), "utf8").replaceAll(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

/** The declarations of the first rule whose selector list includes this selector. */
function rule(css: string, selector: string): Map<string, string> {
  const wanted = selector.replaceAll(/\s+/g, " ").trim();
  for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const listed = selectors.split(",").map((one) => one.replaceAll(/\s+/g, " ").trim());
    if (listed.includes(wanted)) {
      return new Map(
        [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
          name,
          value.replaceAll(/\s+/g, " ").trim(),
        ]),
      );
    }
  }
  throw new Error(`No rule for ${selector}`);
}

const button = sheet("Button");
// The spinner is shared with Loading state (PLT-83).
const spinner = sheet("Spinner");
const tooltip = sheet("Tooltip");
const keycap = sheet("Keycap");

const markup = (element: React.ReactElement) => renderToStaticMarkup(element);

describe("PLT-59 button variants and sizes", () => {
  it("offers the four variants and three sizes of ENG-006 §6", () => {
    expect([...buttonVariants]).toEqual(["primary", "secondary", "ghost", "danger"]);
    expect([...buttonSizes]).toEqual(["sm", "md", "lg"]);
  });

  it.each(buttonVariants.flatMap((v) => buttonSizes.map((s) => [v, s] as const)))(
    "renders %s at size %s with its attributes",
    (variant, size) => {
      const html = markup(
        <Button variant={variant} size={size}>
          Create task
        </Button>,
      );
      expect(html).toContain(`data-variant="${variant}"`);
      expect(html).toContain(`data-size="${size}"`);
      expect(html).toContain('type="button"');
      expect(html).toContain("Create task");
    },
  );

  it("takes its height from the size.control tokens, which follow the density", () => {
    for (const size of buttonSizes) {
      expect(rule(button, `.vps-button[data-size="${size}"]`).get("block-size")).toBe(
        `var(--size-control-${size})`,
      );
    }
  });

  it("is a pill (§14.1), flat, with the body-strong label (§4)", () => {
    const base = rule(button, ".vps-button");
    expect(base.get("border-radius")).toBe("var(--radius-pill)");
    expect(base.get("font-weight")).toBe("var(--type-body-strong-weight)");
    expect(base.get("font-size")).toBe("var(--type-body-strong-size)");
    expect(base.has("background-image")).toBe(false);
    expect(button).not.toMatch(/gradient\(/);
  });

  it("primary uses accent.default and accent.on (§6)", () => {
    const primary = rule(button, '.vps-button[data-variant="primary"]');
    expect(primary.get("--vps-button-bg")).toBe("var(--color-accent-default)");
    expect(primary.get("--vps-button-text")).toBe("var(--color-accent-on)");
    expect(
      rule(button, '.vps-button[data-variant="primary"][data-hovered]').get(
        "--vps-button-bg",
      ),
    ).toBe("var(--color-accent-hover)");
    expect(
      rule(button, '.vps-button[data-variant="primary"][data-pressed]').get(
        "--vps-button-bg",
      ),
    ).toBe("var(--color-accent-pressed)");
  });

  it("secondary is a surface with a hairline, ghost has no border (§13.4, §14.1)", () => {
    const secondary = rule(button, '.vps-button[data-variant="secondary"]');
    expect(secondary.get("--vps-button-bg")).toBe("var(--color-bg-surface)");
    expect(secondary.get("--vps-button-border")).toBe("var(--color-border-default)");
    const ghost = rule(button, '.vps-button[data-variant="ghost"]');
    expect(ghost.get("--vps-button-bg")).toBe("transparent");
    expect(ghost.get("--vps-button-border")).toBe("transparent");
  });

  it("danger uses the status.danger tokens", () => {
    const danger = rule(button, '.vps-button[data-variant="danger"]');
    expect(danger.get("--vps-button-bg")).toBe("var(--color-status-danger-bg)");
    expect(danger.get("--vps-button-text")).toBe("var(--color-status-danger-text)");
    expect(danger.get("--vps-button-border")).toBe("var(--color-status-danger-border)");
  });

  it("styles hover, pressed, focus-visible and disabled through React Aria's attributes", () => {
    for (const variant of buttonVariants) {
      for (const state of ["data-hovered", "data-pressed"]) {
        expect(() =>
          rule(button, `.vps-button[data-variant="${variant}"][${state}]`),
        ).not.toThrow();
      }
    }
    const focus = rule(button, ".vps-button[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("var(--focus-ring-offset)");
    expect(rule(button, ".vps-button[data-disabled]").get("--vps-button-text")).toBe(
      "var(--color-text-disabled)",
    );
  });

  it("has no shortcut property and no keycap on its face (PLT-29)", () => {
    // @ts-expect-error PLT-29: a button takes no shortcut, only a tooltip shows one
    const withShortcut = <Button shortcut="C">Create</Button>;
    expect(markup(withShortcut)).not.toContain("vps-keycap");
  });
});

describe("PLT-59 button icons", () => {
  it("shows an icon on either side, in the label colour", () => {
    const html = markup(
      <Button iconStart={Plus} iconEnd={Plus}>
        Add
      </Button>,
    );
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html).toContain("color:currentColor");
    expect(html).toContain("width:var(--size-icon-md)");
  });

  it("steps the icon down in the small button", () => {
    expect(
      markup(
        <Button size="sm" iconStart={Plus}>
          Add
        </Button>,
      ),
    ).toContain("width:var(--size-icon-sm)");
  });
});

describe("PLT-59 button loading and disabled", () => {
  it("ignores presses, keeps focus, and announces busy while loading", () => {
    const html = markup(<Button isLoading>Create task</Button>);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('data-pending="true"');
    // Not the disabled attribute: a disabled button would lose focus.
    expect(html).not.toMatch(/\sdisabled=""/);
    // React Aria names the indeterminate progress bar in its announcement.
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Loading"');
    expect(html).toContain("Create task");
  });

  it("names the announcement from loadingLabel", () => {
    expect(
      markup(
        <Button isLoading loadingLabel="Saving">
          Save
        </Button>,
      ),
    ).toContain('aria-label="Saving"');
  });

  it("keeps its width: the label stays in the layout and the spinner sits over it", () => {
    expect(rule(button, ".vps-button__spinner").get("position")).toBe("absolute");
    expect(rule(button, ".vps-button__spinner").get("inset")).toBe("0");
    expect(
      rule(button, ".vps-button[data-pending] .vps-button__content").get("opacity"),
    ).toBe("0");
  });

  it("shows no spinner and no pending state when idle", () => {
    const html = markup(<Button>Create task</Button>);
    expect(html).not.toContain("progressbar");
    expect(html).not.toContain("data-pending");
  });

  it("disables the control and marks it", () => {
    const html = markup(<Button isDisabled>Create task</Button>);
    expect(html).toContain("disabled");
    expect(html).toContain('data-disabled="true"');
  });
});

describe("PLT-59 icon button", () => {
  it("is a circle at the control size", () => {
    const html = markup(<IconButton icon={ListFilter} label="Filter" />);
    expect(html).toContain('data-shape="circle"');
    expect(rule(button, '.vps-button[data-shape="circle"]').get("aspect-ratio")).toBe(
      "1",
    );
    for (const size of buttonSizes) {
      expect(
        rule(button, `.vps-button[data-shape="circle"][data-size="${size}"]`).get(
          "inline-size",
        ),
      ).toBe(`var(--size-control-${size})`);
    }
  });

  it("uses its label as the accessible name", () => {
    expect(markup(<IconButton icon={ListFilter} label="Filter" />)).toContain(
      'aria-label="Filter"',
    );
  });

  it("refuses to compile without a name (PLT-31)", () => {
    // @ts-expect-error PLT-31: an icon button needs a label
    const unnamed = <IconButton icon={ListFilter} />;
    // @ts-expect-error PLT-31: the name is the label, not an aria-label
    const ariaOnly = <IconButton icon={ListFilter} label="Filter" aria-label="Other" />;
    // @ts-expect-error PLT-31: an icon button has no children
    const kids = <IconButton icon={ListFilter} label="A" children="B" />;
    expect([unnamed, ariaOnly, kids]).toHaveLength(3);
  });

  it("has its tooltip: linked to the button, with the label and the shortcut", () => {
    const open = markup(
      <IconButton
        icon={Plus}
        label="Create task"
        shortcut="C"
        tooltipOpen
        platform="mac"
      />,
    );
    // React Aria links the open tooltip to its trigger as the description.
    expect(open).toMatch(/aria-describedby="[^"]+"/);
    const content = markup(
      <TooltipContent label="Create task" shortcut="C" platform="mac" />,
    );
    expect(content).toContain("Create task");
    expect(content).toContain('aria-label="C"');
  });

  it("shows no shortcut on the button itself", () => {
    expect(
      markup(<IconButton icon={Plus} label="Create task" shortcut="C" />),
    ).not.toContain("vps-keycap");
  });
});

describe("PLT-59 tooltip", () => {
  it("is a light bubble: bg.overlay, hairline, elevation 2, radius control (§14.3)", () => {
    const bubble = rule(tooltip, ".vps-tooltip");
    expect(bubble.get("background")).toBe("var(--color-bg-overlay)");
    expect(bubble.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-default)",
    );
    expect(bubble.get("box-shadow")).toBe("var(--elevation-2)");
    expect(bubble.get("border-radius")).toBe("var(--radius-control)");
    expect(bubble.get("color")).toBe("var(--color-text-primary)");
  });

  it("opens on a short hover delay and closes at once", () => {
    expect(tooltipOpenDelay).toBeGreaterThan(0);
    expect(tooltipOpenDelay).toBeLessThanOrEqual(500);
    expect(tooltipCloseDelay).toBe(0);
  });

  it("holds the label and, when given, the keycaps", () => {
    const plain = markup(<TooltipContent label="Search" />);
    expect(plain).toContain("Search");
    expect(plain).not.toContain("vps-keycap");
    const keyed = markup(<TooltipContent label="Search" shortcut="/" />);
    expect(keyed).toContain('class="vps-keycap"');
  });
});

describe("PLT-59 tooltip motion", () => {
  it("moves only in and out, with the motion tokens", () => {
    expect(rule(tooltip, ".vps-tooltip[data-entering]").get("animation")).toBe(
      "vps-tooltip-in var(--motion-fast) var(--motion-easing-standard)",
    );
    expect(rule(tooltip, ".vps-tooltip[data-exiting]").get("animation")).toBe(
      "vps-tooltip-out var(--motion-fast) var(--motion-easing-exit) forwards",
    );
  });

  it("reduced motion removes the movement and keeps the fade", () => {
    const reduced =
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\})\s*\}/.exec(tooltip);
    expect(reduced?.[1]).toContain("--vps-tooltip-shift: var(--space-0)");
    // Every movement is the shift, so none is left; the fade is the animation's opacity.
    const moves = [...tooltip.matchAll(/translate\(([^)]*)\)/g)].map(([, to]) => to);
    expect(moves.length).toBeGreaterThan(0);
    for (const move of moves) expect(move).toMatch(/--vps-tooltip-[xy]/);
    expect(tooltip).toMatch(/@keyframes vps-tooltip-in\s*\{\s*from\s*\{\s*opacity: 0/);
  });

  it("keeps every animation within the fast token, at most 120 ms (§5)", () => {
    const durations = [...tooltip.matchAll(/animation:\s*[\w-]+\s+(var\([^)]+\))/g)].map(
      ([, duration]) => duration,
    );
    expect(durations.length).toBe(2);
    for (const duration of durations) expect(duration).toBe("var(--motion-fast)");
  });

  it("turns the button's spinner into a fade and drops its transition", () => {
    const reducedBlock = (css: string) =>
      /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\n\})/.exec(css)?.[1];
    expect(reducedBlock(spinner)).toContain("vps-spinner-pulse var(--motion-fast)");
    expect(reducedBlock(button)).toContain("transition: none");
  });
});

describe("PLT-59 keycap", () => {
  const keys = (html: string) =>
    [...html.matchAll(/<kbd[^>]*>([^<]*)<\/kbd>/g)].map((m) => m[1]);

  it("draws a key in Geist Mono on bg.subtle with a hairline and radius mark (§14.3)", () => {
    const key = rule(keycap, ".vps-keycap");
    expect(key.get("font-family")).toBe("var(--type-mono-family)");
    expect(key.get("background")).toBe("var(--color-bg-subtle)");
    expect(key.get("color")).toBe("var(--color-text-secondary)");
    expect(key.get("border-radius")).toBe("var(--radius-mark)");
    expect(key.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-default)",
    );
  });

  it("renders a single key", () => {
    const html = markup(<Keycap keys="C" platform="other" />);
    expect(keys(html)).toEqual(["C"]);
    expect(html).toContain('aria-label="C"');
  });

  it("renders a sequence with a muted 'then' between the keys", () => {
    const html = markup(<Keycap keys="G then P" platform="other" />);
    expect(keys(html)).toEqual(["G", "P"]);
    expect(html).toContain('class="vps-keycaps__then" aria-hidden="true">then<');
    expect(html).toContain('aria-label="G then P"');
    expect(rule(keycap, ".vps-keycaps__then").get("color")).toBe(
      "var(--color-text-muted)",
    );
  });

  it("renders Mod as ⌘ on a Mac and Ctrl elsewhere", () => {
    expect(keys(markup(<Keycap keys="Mod+K" platform="mac" />))).toEqual(["⌘", "K"]);
    expect(keys(markup(<Keycap keys="Mod+K" platform="other" />))).toEqual(["Ctrl", "K"]);
  });

  it("renders the modifier glyphs on a Mac and words elsewhere", () => {
    expect(keys(markup(<Keycap keys="Mod+Shift+Alt+Ctrl+P" platform="mac" />))).toEqual([
      "⌘",
      "⇧",
      "⌥",
      "⌃",
      "P",
    ]);
    expect(keys(markup(<Keycap keys="Shift+Alt+C" platform="other" />))).toEqual([
      "Shift",
      "Alt",
      "C",
    ]);
  });

  it("accepts the glyphs as written", () => {
    expect(keys(markup(<Keycap keys="⌘+⌥+⌃+⇧" platform="other" />))).toEqual([
      "Win",
      "Alt",
      "Ctrl",
      "Shift",
    ]);
  });

  it("speaks keys as words, not glyphs", () => {
    expect(shortcutName(parseShortcut("Mod+K", "mac"))).toBe("Command K");
    expect(shortcutName(parseShortcut("Mod+K", "other"))).toBe("Control K");
    expect(shortcutName(parseShortcut("G then P", "mac"))).toBe("G then P");
    expect(markup(<Keycap keys="Mod+K" platform="mac" />)).toContain(
      'aria-label="Command K"',
    );
  });

  it("falls back to Ctrl before the browser has told us the platform", () => {
    expect(keys(markup(<Keycap keys="Mod+K" />))).toEqual(["Ctrl", "K"]);
  });

  describe("platform detection", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("reads a Mac from the user agent data, then from the platform string", () => {
      vi.stubGlobal("navigator", { userAgentData: { platform: "macOS" }, platform: "" });
      expect(detectPlatform()).toBe("mac");
      vi.stubGlobal("navigator", { platform: "MacIntel" });
      expect(detectPlatform()).toBe("mac");
    });

    it("treats everything else as Ctrl", () => {
      vi.stubGlobal("navigator", { platform: "Win32" });
      expect(detectPlatform()).toBe("other");
      vi.stubGlobal("navigator", { userAgentData: { platform: "Linux" }, platform: "" });
      expect(detectPlatform()).toBe("other");
    });
  });
});
