// The Popover, Menu, Submenu and Tabs of PLT-64 (Linear ENG-006 §5, §6, §8, §13.4,
// §14.1, §14.3, §16; PLT-34). Stylesheets are read as text and checked rule by rule, because
// a browser would apply exactly these rules; markup comes from the server renderer. Opening,
// arrow keys, Right and Left, hover intent and focus return belong to React Aria (ADR-013
// §4); the stories' play functions walk through them in a browser, and the axe run covers
// every story in all four appearance combinations.
import {
  Copy,
  Menu,
  MenuItem,
  type MenuItemProps,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
  Pencil,
  PopoverTrigger,
  SubmenuItem,
  Tabs,
  Trash2,
  Button,
} from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import {
  Popover,
  PopoverSurface,
  popoverOffset,
  submenuAlignment,
  submenuOpenDelay,
} from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { provided } from "./provided";

const componentsDirectory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const read = (name: string, extension: string) =>
  readFileSync(join(componentsDirectory, `${name}.${extension}`), "utf8");
const sheet = (name: string): string =>
  read(name, "css").replaceAll(/\/\*[\s\S]*?\*\//g, "");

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

const popover = sheet("Popover");
const menu = sheet("Menu");
const tabs = sheet("Tabs");
const markup = (element: React.ReactElement) => renderToStaticMarkup(element);
const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length;

describe("PLT-64 Popover", () => {
  it("is an opaque overlay card: hairline, elevation 2, radius card, 4 px padding (§5, §14.3)", () => {
    const surface = rule(popover, ".vps-popover");
    expect(surface.get("background")).toBe("var(--color-bg-overlay)");
    expect(surface.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-default)",
    );
    expect(surface.get("box-shadow")).toBe("var(--elevation-2)");
    expect(surface.get("border-radius")).toBe("var(--radius-card)");
    expect(surface.get("padding")).toBe("var(--space-4)");
    expect(surface.get("color")).toBe("var(--color-text-primary)");
  });

  it("has no blur and no translucency on the content surface (§5)", () => {
    expect(popover).not.toMatch(
      /backdrop-filter|blur\(|opacity: 0\.|rgba?\(|transparent/,
    );
  });

  it("fades with motion.fast and does not move (§5)", () => {
    expect(rule(popover, ".vps-popover[data-entering]").get("animation")).toBe(
      "vps-popover-in var(--motion-fast) var(--motion-easing-standard)",
    );
    expect(rule(popover, ".vps-popover[data-exiting]").get("animation")).toBe(
      "vps-popover-out var(--motion-fast) var(--motion-easing-exit) forwards",
    );
    expect(popover).not.toMatch(/translate|scale\(|transform/);
  });

  it("derives its gap from the space.4 token, as a number for the positioning", () => {
    expect(popoverOffset).toBe(Number.parseFloat(resolvedThemes.light["space.4"]));
    expect(popoverOffset).toBe(Number.parseFloat(resolvedThemes.dark["space.4"]));
    expect(popoverOffset).toBeGreaterThan(0);
    // A submenu lines its first row up with the item that opened it: padding plus hairline.
    expect(submenuAlignment).toBe(
      -(
        Number.parseFloat(resolvedThemes.light["space.4"]) +
        Number.parseFloat(resolvedThemes.light["border.width.default"])
      ),
    );
  });

  it("renders the static surface in the page", () => {
    const html = markup(
      <PopoverSurface>
        <span>Body</span>
      </PopoverSurface>,
    );
    expect(html).toContain('class="vps-popover"');
    expect(html).toContain("Body");
    expect(rule(popover, ".vps-popover[data-static]").get("overflow")).toBe("visible");
  });

  it("renders its trigger closed, naming a popup that is not yet open", () => {
    const html = markup(
      <PopoverTrigger trigger={<Button>Reminders</Button>} label="Reminders">
        Body
      </PopoverTrigger>,
    );
    expect(html).toContain("Reminders</span></button>");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("vps-popover");
  });

  it("is used by Select, Menu and submenus, and exports a Popover", () => {
    expect(read("Select", "tsx")).toMatch(/from "\.\/internal\/ListBoxPopover"/);
    expect(read("internal/ListBoxPopover", "tsx")).toMatch(/from "\.\.\/Popover"/);
    expect(read("Select", "tsx")).not.toMatch(/offset=\{/);
    expect(read("Menu", "tsx")).toMatch(/from "\.\/Popover"/);
    expect(Popover).toBeTypeOf("function");
  });
});

const actions = (
  <>
    <MenuSection title="Task">
      <MenuItem id="edit" icon={Pencil} shortcut="E">
        Edit
      </MenuItem>
      <MenuItem id="duplicate" icon={Copy} isDisabled>
        Duplicate
      </MenuItem>
      <SubmenuItem id="assign" menu={<MenuItem id="ada">Ada</MenuItem>}>
        Assign to
      </SubmenuItem>
    </MenuSection>
    <MenuSeparator />
    <MenuItem id="delete" icon={Trash2} isDanger>
      Delete task
    </MenuItem>
  </>
);

describe("PLT-64 Menu", () => {
  it("is role menu with a name, menuitem items, a group per section and a separator", () => {
    const html = markup(<Menu aria-label="Task actions">{actions}</Menu>);
    expect(html).toContain('role="menu"');
    expect(html).toContain('aria-label="Task actions"');
    expect(count(html, /role="menuitem"/g)).toBe(4);
    expect(html).toContain('role="group"');
    expect(html).toContain('role="separator"');
    // The section header names its group.
    expect(html).toMatch(/role="group"[^>]*aria-labelledby="([^"]+)"/);
    const header = /aria-labelledby="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(html).toContain(`id="${header}"`);
  });

  it("names an item by its label, and adds the keys it shows when it has a shortcut (WCAG 2.5.3)", () => {
    const html = markup(
      provided(
        <Menu aria-label="Task actions">
          <MenuItem id="edit" shortcut="E">
            Edit
          </MenuItem>
          <MenuItem id="copy" shortcut="Mod+Shift+C">
            Copy link
          </MenuItem>
          <MenuItem id="go" shortcut="G then P">
            Go to projects
          </MenuItem>
          <MenuItem id="plain">Plain</MenuItem>
        </Menu>,
        { platform: "mac" },
      ),
    );
    expect(html).toContain('aria-label="Edit E"');
    expect(html).toContain('aria-label="Copy link ⌘ ⇧ C"');
    expect(html).toContain('aria-label="Go to projects G then P"');
    // An item with no shortcut is named by its content, which is the label alone.
    expect(html).not.toContain('aria-label="Plain');
    // The icon is decoration.
    expect(markup(<Menu aria-label="Icons">{actions}</Menu>)).toMatch(
      /vps-menu__icon[^>]*><svg[^>]*aria-hidden="true"/,
    );
  });

  it("shows the shortcut as keycaps at the end of the row", () => {
    const html = markup(
      provided(
        <Menu aria-label="Shortcuts">
          <MenuItem id="copy" shortcut="Mod+Shift+C">
            Copy link
          </MenuItem>
          <MenuItem id="go" shortcut="G then P">
            Go to projects
          </MenuItem>
        </Menu>,
        { platform: "mac" },
      ),
    );
    expect(html).toContain('aria-label="Command Shift C"');
    expect(html).toContain('aria-label="G then P"');
    expect(count(html, /class="vps-keycap"/g)).toBe(5);
  });

  it("marks a disabled item aria-disabled, and a submenu item as opening a menu", () => {
    const html = markup(<Menu aria-label="Task actions">{actions}</Menu>);
    expect(html).toMatch(/aria-disabled="true"[^>]*>(?:(?!<\/div>).)*Duplicate/s);
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    // The chevron is decoration: aria-haspopup already says the item opens a menu.
    expect(html).toMatch(/class="vps-menu__end" aria-hidden="true"/);
  });

  it("makes a danger item carry an icon, and says so in a data attribute", () => {
    const html = markup(<Menu aria-label="Task actions">{actions}</Menu>);
    expect(html).toContain("data-danger");
    const danger = html.slice(html.indexOf("data-danger"));
    expect(danger).toContain("vps-menu__icon");
    // @ts-expect-error PLT-64: a danger item without an icon is refused by the types
    const noIcon: MenuItemProps = { id: "x", isDanger: true, children: "X" };
    expect(noIcon.icon).toBeUndefined();
  });

  it("uses menuitemradio in a single selection and menuitemcheckbox in a multiple one", () => {
    const items = (
      <>
        <MenuItem id="a">A</MenuItem>
        <MenuItem id="b">B</MenuItem>
      </>
    );
    const single = markup(
      <Menu aria-label="One" selectionMode="single" defaultSelectedKey="a">
        {items}
      </Menu>,
    );
    expect(count(single, /role="menuitemradio"/g)).toBe(2);
    expect(single).toContain('aria-checked="true"');
    expect(single).toContain('aria-checked="false"');
    const multiple = markup(
      <Menu
        aria-label="Many"
        selectionMode="multiple"
        defaultSelectedKeys={new Set(["a", "b"])}
      >
        {items}
      </Menu>,
    );
    expect(count(multiple, /role="menuitemcheckbox"/g)).toBe(2);
    expect(count(multiple, /aria-checked="true"/g)).toBe(2);
    expect(markup(<Menu aria-label="None">{items}</Menu>)).not.toContain("aria-checked");
  });

  it("shows a check on a chosen item, never colour alone (§8)", () => {
    const html = markup(
      <Menu aria-label="One" selectionMode="single" defaultSelectedKey="a">
        <MenuItem id="a">A</MenuItem>
        <MenuItem id="b">B</MenuItem>
      </Menu>,
    );
    // One check, in the end slot of the chosen item; the other end slot is empty.
    expect(count(html, /<svg/g)).toBe(1);
    expect(count(html, /class="vps-menu__end"/g)).toBe(2);
  });

  it("renders the trigger closed, as a button that has a menu", () => {
    const html = markup(
      <MenuTrigger trigger={<Button>Actions</Button>} aria-label="Actions">
        {actions}
      </MenuTrigger>,
    );
    expect(html).toContain('aria-haspopup="true"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="menu"');
  });

  // A server render cannot open a popover, so this reads what Menu hands to React Aria. Menu
  // uses hooks, so it is called inside a component that renders nothing. The Sidebar
  // "switcher menu" play function checks the resulting name in a browser.
  it("is named by its own aria-label, not by the button that opens it (PLT-78)", () => {
    const handed = (
      props: Partial<Pick<Parameters<typeof Menu>[0], "aria-label" | "aria-labelledby">>,
    ) => {
      let element: React.ReactElement<Record<string, unknown>> | undefined;
      function Probe() {
        element = Menu({ children: null, ...props }) as React.ReactElement<
          Record<string, unknown>
        >;
        return null;
      }
      markup(<Probe />);
      if (!element) throw new Error("Menu did not render");
      return element.props;
    };
    expect(handed({ "aria-label": "Workspace menu" })["aria-labelledby"]).toBeNull();
    // Without a name of its own, the trigger's name stays in place: undefined, unlike null,
    // does not replace the lent aria-labelledby.
    expect(handed({})["aria-labelledby"]).toBeUndefined();
    // A caller's own aria-labelledby is passed through.
    expect(
      handed({ "aria-label": "Workspace menu", "aria-labelledby": "heading" })[
        "aria-labelledby"
      ],
    ).toBe("heading");
  });

  it("opens a submenu after a hover delay, and at once by keyboard", () => {
    expect(submenuOpenDelay).toBeGreaterThan(0);
    expect(read("Menu", "tsx")).toMatch(/<SubmenuTrigger delay=\{delay\}/);
  });

  it("has 32 px items, an inset hover at radius.control, 8 px side padding (§14.3, §19.2)", () => {
    const item = rule(menu, ".vps-menu__item");
    expect(item.get("min-block-size")).toBe("var(--size-menu-item)");
    expect(resolvedThemes.light["space.32"]).toBe("32px");
    expect(item.get("border-radius")).toBe("var(--radius-control)");
    expect(item.get("padding")).toBe("0 var(--space-8)");
    expect(item.get("gap")).toBe("var(--space-8)");
    expect(rule(menu, ".vps-menu__item[data-hovered]").get("background")).toBe(
      "var(--color-bg-hover)",
    );
    expect(rule(menu, ".vps-menu__item[data-pressed]").get("background")).toBe(
      "var(--color-bg-pressed)",
    );
  });

  it("gives touch screens the 44 px target (§8)", () => {
    expect(menu).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.vps-menu__item\s*\{\s*min-block-size: var\(--size-touch\)/,
    );
  });

  it("keeps the focus ring inside the item, because the card clips outside it (§5)", () => {
    const focus = rule(menu, ".vps-menu__item[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("calc(var(--focus-ring-offset) * -1)");
  });

  it("uses the danger text and icon colours for a danger item", () => {
    const danger = rule(menu, ".vps-menu__item[data-danger]");
    expect(danger.get("--vps-menu-text")).toBe("var(--color-status-danger-text)");
    expect(danger.get("--vps-menu-icon")).toBe("var(--color-status-danger-icon)");
  });

  it("uses text.disabled for a disabled item, which is exempt from contrast (§3.2)", () => {
    const disabled = rule(menu, ".vps-menu__item[data-disabled]");
    expect(disabled.get("--vps-menu-text")).toBe("var(--color-text-disabled)");
    expect(disabled.get("cursor")).toBe("not-allowed");
  });

  it("keeps the end slot one icon wide so labels line up with or without a check", () => {
    const end = rule(menu, ".vps-menu__end");
    expect(end.get("inline-size")).toBe("var(--size-icon-md)");
    expect(end.get("block-size")).toBe("var(--size-icon-md)");
  });

  it("styles the section header as muted label text, and the separator as a hairline", () => {
    expect(rule(menu, ".vps-menu__header").get("color")).toBe("var(--color-text-muted)");
    const separator = rule(menu, ".vps-menu__separator");
    expect(separator.get("block-size")).toBe("var(--border-width-default)");
    expect(separator.get("background")).toBe("var(--color-border-subtle)");
  });
});

const items = [
  { id: "overview", label: "Overview", panel: "Summary" },
  { id: "activity", label: "Activity", panel: "Changes" },
  { id: "issues", label: "Issues", count: 12, panel: "Open issues" },
  { id: "archive", label: "Archive", isDisabled: true },
] as const;

describe("PLT-64 Tabs", () => {
  const html = markup(
    <Tabs aria-label="Project" tabs={items} defaultSelectedKey="activity" />,
  );

  it("is a tablist with a name, tabs and one tabpanel", () => {
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Project"');
    expect(count(html, /role="tab"/g)).toBe(4);
    expect(count(html, /role="tabpanel"/g)).toBe(1);
  });

  it("marks one tab selected; the roving tab stop is walked in the Keyboard story", () => {
    expect(count(html, /aria-selected="true"/g)).toBe(1);
    expect(count(html, /aria-selected="false"/g)).toBe(3);
    expect(html).toMatch(/aria-selected="true"[^>]*>(?:(?!<\/div>).)*Activity/s);
  });

  it("wires the selected tab and its panel to each other", () => {
    const [, tabId = "", panelId = ""] =
      /id="([^"]+)"[^>]*aria-selected="true"[^>]*aria-controls="([^"]+)"/.exec(html) ??
      [];
    expect(tabId).not.toBe("");
    expect(panelId).toBe(tabId.replace("-tab-", "-tabpanel-"));
    const panel = /<div[^>]*role="tabpanel"[^>]*>/.exec(html)?.[0] ?? "";
    expect(panel).toContain(`id="${panelId}"`);
    expect(panel).toContain(`aria-labelledby="${tabId}"`);
  });

  it("marks a disabled tab", () => {
    expect(html).toMatch(/aria-disabled="true"[^>]*>(?:(?!<\/div>).)*Archive/s);
  });

  it("shows a count after the label, in muted tabular text, and an optional icon", () => {
    expect(html).toMatch(/vps-tab__label">Issues<\/span><span class="vps-tab__count">12/);
    expect(html).not.toContain("vps-tab__icon");
    const withIcon = markup(
      <Tabs
        aria-label="With icons"
        tabs={[
          { id: "a", label: "A", icon: Pencil },
          { id: "b", label: "B" },
        ]}
      />,
    );
    expect(count(withIcon, /vps-tab__icon/g)).toBe(1);
    expect(withIcon).toContain("data-has-icon");
    expect(rule(tabs, ".vps-tab__count").get("color")).toBe("var(--color-text-muted)");
  });

  it("gives a tab with no content a hidden, empty panel, so aria-controls has a target", () => {
    const bare = markup(
      <Tabs
        aria-label="Bare"
        tabs={[
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ]}
      />,
    );
    expect(bare).toMatch(/aria-controls="([^"]+)"/);
    const target = /aria-controls="([^"]+)"/.exec(bare)?.[1] ?? "";
    expect(bare).toContain(`id="${target}"`);
    expect(bare).toContain("data-empty");
    expect(rule(tabs, ".vps-tabs__panel[data-empty]").get("display")).toBe("none");
  });

  it("is a pill at size.control.sm with a hairline outline (§13.4, §14.1)", () => {
    const tab = rule(tabs, ".vps-tab");
    expect(tab.get("block-size")).toBe("var(--size-control-sm)");
    expect(tab.get("border-radius")).toBe("var(--radius-pill)");
    expect(tab.get("border")).toBe(
      "var(--border-width-default) solid var(--vps-tab-border)",
    );
    expect(tab.get("--vps-tab-border")).toBe("var(--color-border-default)");
    expect(tab.get("--vps-tab-bg")).toBe("transparent");
  });

  it("selects neutrally: bg.pressed, primary text, the field border, and no accent (§13.4)", () => {
    const selected = rule(tabs, ".vps-tab[data-selected]");
    expect(selected.get("--vps-tab-bg")).toBe("var(--color-bg-pressed)");
    expect(selected.get("--vps-tab-text")).toBe("var(--color-text-primary)");
    expect(selected.get("--vps-tab-border")).toBe("var(--color-border-field)");
    expect(tabs).not.toMatch(/accent/);
  });

  it("styles hover and pressed with the neutral fills", () => {
    expect(rule(tabs, ".vps-tab[data-hovered]").get("--vps-tab-bg")).toBe(
      "var(--color-bg-hover)",
    );
    expect(rule(tabs, ".vps-tab[data-pressed]").get("--vps-tab-bg")).toBe(
      "var(--color-bg-pressed)",
    );
  });

  it("keeps the focus ring inside the pill, because the scrolling list clips outside it", () => {
    const focus = rule(tabs, ".vps-tab[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("calc(var(--focus-ring-offset) * -1)");
  });

  it("scrolls sideways on overflow and never wraps (§6)", () => {
    const list = rule(tabs, ".vps-tabs__list");
    expect(list.get("overflow-x")).toBe("auto");
    expect(rule(tabs, ".vps-tab").get("flex")).toBe("none");
    expect(rule(tabs, ".vps-tab").get("white-space")).toBe("nowrap");
  });

  it("uses text.disabled for a disabled tab, and gives touch screens 44 px (§3.2, §8)", () => {
    expect(rule(tabs, ".vps-tab[data-disabled]").get("--vps-tab-text")).toBe(
      "var(--color-text-disabled)",
    );
    expect(tabs).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.vps-tab\s*\{\s*min-block-size: var\(--size-touch\)/,
    );
  });

  it("has no underline style (PLT-34)", () => {
    expect(tabs).not.toMatch(/underline|border-bottom|border-block-end|text-decoration/);
    // One style: the component takes no variant.
    expect(read("Tabs", "tsx")).not.toMatch(/variant/i);
  });
});
