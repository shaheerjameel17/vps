// The command palette of PLT-66 (Linear ENG-006 §5, §6, §7, §13, §14.3, §14.5, §16; PRD-008 §5).
// Stylesheets are read as text and checked rule by rule; markup comes from the server renderer.
// Focus trap and return, filtering, the empty state announcement, arrows, Enter, Escape and
// Backspace on the chip, and the Mod+K listener with a real document are walked through by the
// stories' play functions in a browser (ADR-013 §4); the decision the shortcut makes is a pure
// function and is tested here on both platforms.
import { CommandPalette, MenuItem, MenuSection, SidebarSwitcher } from "@vps/ui";
import {
  commandPaletteShortcut,
  defaultEmptyMessage,
  isAnotherModalOpen,
  isCommandPaletteShortcut,
  type ShortcutEventLike,
} from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const read = (name: string, extension: string) =>
  readFileSync(join(componentsDirectory, `${name}.${extension}`), "utf8");
const strip = (source: string) => source.replaceAll(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of the first rule whose selector list includes this selector. */
function rule(source: string, selector: string): Map<string, string> {
  const wanted = selector.replaceAll(/\s+/g, " ").trim();
  for (const [, selectors = "", body = ""] of source.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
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

const key = (overrides: Partial<ShortcutEventLike> = {}): ShortcutEventLike => ({
  key: "k",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...overrides,
});

describe("PLT-66 Mod+K decision", () => {
  it("is written as Mod+K for Keycap and Tooltip", () => {
    expect(commandPaletteShortcut).toBe("Mod+K");
  });

  it("opens on Command+K on a Mac, and not on Ctrl+K (kill line)", () => {
    expect(isCommandPaletteShortcut(key({ metaKey: true }), "mac")).toBe(true);
    expect(isCommandPaletteShortcut(key({ ctrlKey: true }), "mac")).toBe(false);
    expect(isCommandPaletteShortcut(key({ metaKey: true, ctrlKey: true }), "mac")).toBe(
      false,
    );
  });

  it("opens on Ctrl+K elsewhere, and not on the Windows key", () => {
    expect(isCommandPaletteShortcut(key({ ctrlKey: true }), "other")).toBe(true);
    expect(isCommandPaletteShortcut(key({ metaKey: true }), "other")).toBe(false);
    expect(isCommandPaletteShortcut(key({ metaKey: true, ctrlKey: true }), "other")).toBe(
      false,
    );
  });

  it("accepts a capital K (caps lock) and ignores other keys", () => {
    expect(isCommandPaletteShortcut(key({ key: "K", ctrlKey: true }), "other")).toBe(
      true,
    );
    expect(isCommandPaletteShortcut(key({ key: "j", ctrlKey: true }), "other")).toBe(
      false,
    );
    expect(isCommandPaletteShortcut(key({ key: "k" }), "other")).toBe(false);
  });

  it.each([
    ["Shift", { shiftKey: true }],
    ["Alt", { altKey: true }],
  ])("ignores a chord with %s down", (_name, extra) => {
    expect(isCommandPaletteShortcut(key({ ctrlKey: true, ...extra }), "other")).toBe(
      false,
    );
    expect(isCommandPaletteShortcut(key({ metaKey: true, ...extra }), "mac")).toBe(false);
  });

  it.each(["mac", "other"] as const)(
    "is ignored during IME composition on %s",
    (platform) => {
      const chord = platform === "mac" ? { metaKey: true } : { ctrlKey: true };
      expect(
        isCommandPaletteShortcut(key({ ...chord, isComposing: true }), platform),
      ).toBe(false);
      expect(isCommandPaletteShortcut(key({ ...chord, keyCode: 229 }), platform)).toBe(
        false,
      );
      expect(isCommandPaletteShortcut(key({ ...chord, keyCode: 75 }), platform)).toBe(
        true,
      );
    },
  );

  it("ignores a held key and an event another handler has taken", () => {
    expect(isCommandPaletteShortcut(key({ ctrlKey: true, repeat: true }), "other")).toBe(
      false,
    );
    expect(
      isCommandPaletteShortcut(key({ ctrlKey: true, defaultPrevented: true }), "other"),
    ).toBe(false);
  });
});

describe("PLT-66 another modal open", () => {
  const root = (matching: string[]) =>
    ({
      querySelector: (selector: string) =>
        matching.some((part) => selector.includes(part)) ? {} : null,
    }) as unknown as ParentNode;

  it("is true for a React Aria modal or an aria-modal dialog, false for neither", () => {
    expect(isAnotherModalOpen(root(["data-ismodal"]))).toBe(true);
    expect(isAnotherModalOpen(root(["aria-modal"]))).toBe(true);
    expect(isAnotherModalOpen(root([]))).toBe(false);
  });
});

describe("PLT-66 CommandPalette markup", () => {
  const closed = renderToStaticMarkup(
    <CommandPalette isOpen={false}>
      <MenuSection title="Navigation">
        <MenuItem id="inbox">Go to Inbox</MenuItem>
      </MenuSection>
    </CommandPalette>,
  );

  it("renders nothing while closed, so the page behind keeps its focus order", () => {
    expect(closed).toBe("");
  });

  it("words the empty state with the query", () => {
    expect(defaultEmptyMessage("zzz")).toBe("No results for “zzz”");
  });
});

describe("PLT-66 CommandPalette styles", () => {
  const css = strip(read("CommandPalette", "css"));
  const menu = strip(read("Menu", "css"));

  it("sits on the scrim, near the top of the viewport (§14.3)", () => {
    const overlay = rule(css, ".vps-palette__overlay");
    expect(overlay.get("background")).toBe("var(--color-bg-scrim)");
    expect(overlay.get("align-items")).toBe("flex-start");
    expect(overlay.get("padding")).toContain("var(--space-64)");
  });

  it("is the palette width token, a panel radius, elevation 3, on the overlay fill", () => {
    const panel = rule(css, ".vps-palette");
    expect(panel.get("inline-size")).toBe("var(--size-overlay-palette)");
    expect(panel.get("max-inline-size")).toBe("100%");
    expect(panel.get("background")).toBe("var(--color-bg-overlay)");
    expect(panel.get("border-radius")).toBe("var(--radius-panel)");
    expect(panel.get("box-shadow")).toBe("var(--elevation-3)");
  });

  it("scrolls the results inside a capped height", () => {
    const results = rule(css, ".vps-palette__results");
    expect(results.get("overflow-y")).toBe("auto");
    expect(results.get("max-block-size")).toMatch(/^var\(--size-/);
  });

  it("fades the scrim and the panel within motion.fast", () => {
    expect(css).toMatch(/var\(--motion-fast\)/);
    expect(css).toMatch(/data-entering/);
    expect(css).toMatch(/data-exiting/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("moves nothing but opacity (no transform) so reduced motion has nothing to remove", () => {
    expect(css).not.toMatch(/transform|translate|scale/);
  });

  it("keeps result rows at 32 high in both densities (PLT-54, 9 Dec; ENG-006 §19.2)", () => {
    const item = rule(menu, ".vps-menu__item");
    expect(item.get("min-block-size")).toBe("var(--size-menu-item)");
  });
});

describe("PLT-66 SidebarSwitcher buttons", () => {
  const switcher = (extra: object = {}) =>
    renderToStaticMarkup(
      <SidebarSwitcher label="Vulto Professional Services" mark="VP" {...extra}>
        <MenuItem id="settings">Workspace settings</MenuItem>
      </SidebarSwitcher>,
    );

  it("is unchanged without the buttons: no row, no extra controls", () => {
    const html = switcher();
    expect(html).not.toContain("vps-sidebar__switcher-row");
    expect(html.match(/<button/g)?.length).toBe(1);
  });

  it("adds a search and a new button, named, in a row after the switcher", () => {
    const html = switcher({ onSearch: () => {}, onNew: () => {}, platform: "other" });
    expect(html).toContain("vps-sidebar__switcher-row");
    expect(html).toContain('aria-label="Search"');
    expect(html).toContain('aria-label="New"');
    expect(html.match(/<button/g)?.length).toBe(3);
    expect(html.indexOf("Vulto")).toBeLessThan(html.indexOf('aria-label="Search"'));
  });

  it("adds only the button that was asked for, and accepts other names", () => {
    const html = switcher({ onSearch: () => {}, searchLabel: "Find" });
    expect(html).toContain('aria-label="Find"');
    expect(html).not.toContain('aria-label="New"');
  });

  it("lays the row out so the switcher takes the width", () => {
    const sidebar = strip(read("Sidebar", "css"));
    expect(rule(sidebar, ".vps-sidebar__switcher-row").get("display")).toBe("flex");
    expect(
      rule(sidebar, ".vps-sidebar__switcher-row > .vps-sidebar__switcher").get("flex"),
    ).toBe("1");
  });
});
