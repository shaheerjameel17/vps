// The Sidebar of PLT-65 (Linear ENG-006 §5, §6, §8, §13.4, §14.5, §15.1, §16). Stylesheets are
// read as text and checked rule by rule, because a browser would apply exactly these rules;
// markup comes from the server renderer. Tab order, Enter and Space on section labels, the
// switcher opening its menu, and the hover and focus-within action are walked through by the
// stories' play functions in a browser (ADR-013 §4), and the axe run covers every story in all
// four appearance combinations.
import {
  CalendarRange,
  FolderKanban,
  Inbox,
  MenuItem,
  Plus,
  Sidebar,
  SidebarItem,
  SidebarSection,
  SidebarSubItem,
  SidebarSwitcher,
} from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  firstRuleDeclarations,
  readComponentCss,
  uiComponentsDir as componentsDirectory,
} from "./css";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const read = (name: string, extension: string) =>
  readFileSync(join(componentsDirectory, `${name}.${extension}`), "utf8");
const css = readComponentCss("Sidebar");

/** The declarations of the first rule whose selector list includes this selector. */
const rule = (selector: string, source = css): Map<string, string> =>
  firstRuleDeclarations(source, selector);

const markup = (element: React.ReactElement) => renderToStaticMarkup(element);
const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length;
const full = "Northwind finance transformation programme, phase two";

const sidebar = (
  <Sidebar
    aria-label="Primary"
    header={
      <SidebarSwitcher label="Vulto Professional Services" mark="VP">
        <MenuItem id="settings">Workspace settings</MenuItem>
      </SidebarSwitcher>
    }
  >
    <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} count={3} />
    <SidebarItem href="#/planner" label="Planner" icon={CalendarRange} isCurrent />
    <SidebarSection title="Delivery">
      <SidebarItem
        href="#/projects"
        label={full}
        icon={FolderKanban}
        count={17}
        action={{ icon: Plus, label: "New project", onAction: () => undefined }}
      >
        <SidebarSubItem href="#/harbour" label="Harbour audit" icon={FolderKanban} />
      </SidebarItem>
    </SidebarSection>
    <SidebarSection title="Finance" defaultExpanded={false}>
      <SidebarItem href="#/budget" label="Budget" icon={Inbox} />
    </SidebarSection>
  </Sidebar>
);

describe("PLT-65 Sidebar landmark", () => {
  it("is a nav landmark with an accessible name", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/^<nav class="vps-sidebar" aria-label="Primary">/);
    expect(count(html, /<nav/g)).toBe(1);
  });

  it("requires a name: the types refuse a sidebar without one", () => {
    // @ts-expect-error PLT-65: a sidebar without aria-label is refused by the types
    const unnamed = <Sidebar>{null}</Sidebar>;
    expect(unnamed).toBeDefined();
  });

  it("keeps items in lists, so a screen reader announces how many there are", () => {
    const html = markup(sidebar);
    expect(count(html, /<ul/g)).toBeGreaterThanOrEqual(4);
    expect(html).not.toMatch(/<ul[^>]*>\s*<(?!li)/);
  });

  it("has a width of size.nav.sidebar and scrolls its body, not its header (§5)", () => {
    expect(resolvedThemes.light["size.nav.sidebar"]).toBe("240px");
    expect(rule(".vps-sidebar").get("inline-size")).toBe("var(--size-nav-sidebar)");
    expect(rule(".vps-sidebar__body").get("overflow-y")).toBe("auto");
    expect(rule(".vps-sidebar__header").get("flex")).toBe("none");
  });
});

describe("PLT-65 Sidebar items", () => {
  it("are links with an href, and an icon that is decoration", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/<a [^>]*href="#\/inbox"/);
    expect(html).toMatch(/vps-sidebar__icon"><svg[^>]*aria-hidden="true"/);
    // The items are not in a role="menu" or tablist: they are plain navigation links.
    expect(html).not.toMatch(/role="(menu|menuitem|tab|tablist)"/);
  });

  it("marks the current item aria-current page, and only that item", () => {
    const html = markup(sidebar);
    expect(count(html, /aria-current="page"/g)).toBe(1);
    expect(html).toMatch(/aria-current="page"[^>]*>(?:(?!<\/a>).)*Planner/s);
    expect(markup(<Sidebar aria-label="None">{null}</Sidebar>)).not.toContain(
      "aria-current",
    );
  });

  it("shows a count after the label, inside the link, so the name includes it", () => {
    const html = markup(sidebar);
    expect(html).toMatch(
      /<a [^>]*>(?:(?!<\/a>).)*Inbox<\/span><span class="vps-sidebar__count">3<\/span><\/a>/s,
    );
    // The link has no aria-label, so it is named by its content: "Inbox 3".
    expect(html).not.toMatch(/<a [^>]*aria-label/);
  });

  it("is size.nav.item tall: 30 in Comfortable and 28 in Compact (§14.4a, §15.1)", () => {
    expect(rule(".vps-sidebar__item").get("block-size")).toBe("var(--size-nav-item)");
    expect(resolvedDensities.comfortable["size.nav.item"]).toBe("30px");
    expect(resolvedDensities.compact["size.nav.item"]).toBe("28px");
  });

  it("indents a nested item by a space token, one level", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/vps-sidebar__nested">[\s\S]*Harbour audit/);
    expect(count(html, /vps-sidebar__nested/g)).toBe(1);
    expect(rule(".vps-sidebar__nested").get("padding-inline-start")).toBe(
      "var(--space-20)",
    );
    // SidebarSubItem takes no children: a second level is refused by the types.
    const deeper: ComponentProps<typeof SidebarSubItem> = {
      href: "#/x",
      label: "X",
      icon: Inbox,
      // @ts-expect-error PLT-65: a nested item cannot hold items of its own
      children: null,
    };
    expect(deeper).toBeDefined();
  });
});

describe("PLT-65 Sidebar current state (§13.3, §16 item 1, §22.1)", () => {
  it("is neutral: bg.pressed, primary text, default icon and no visible outline", () => {
    const current = rule(".vps-sidebar__item[data-current]");
    expect(current.get("--vps-sidebar-bg")).toBe("var(--color-bg-pressed)");
    expect(current.get("--vps-sidebar-text")).toBe("var(--color-text-primary)");
    expect(current.get("--vps-sidebar-icon")).toBe("var(--color-icon-default)");
    // The item's own transparent border stays: the accepted exception of ENG-006 §22.1.
    expect(current.has("--vps-sidebar-border")).toBe(false);
  });

  it("does not use the accent anywhere", () => {
    expect(css).not.toMatch(/accent/);
    expect(css).not.toMatch(/color-bg-selected|color-border-selected/);
  });

  it("keeps a transparent border on every item, so an outline that returns moves nothing", () => {
    const item = rule(".vps-sidebar__item");
    expect(item.get("border")).toBe(
      "var(--border-width-default) solid var(--vps-sidebar-border)",
    );
    expect(item.get("--vps-sidebar-border")).toBe("transparent");
  });

  it("gives the workspace mark a neutral fill, primary text and no border (§22.3)", () => {
    const mark = rule(".vps-sidebar__mark");
    expect(mark.get("background")).toBe("var(--color-bg-pressed)");
    expect(mark.get("color")).toBe("var(--color-text-primary)");
    expect([...mark.keys()].filter((name) => /^border(?!-radius)/.test(name))).toEqual(
      [],
    );
    expect(mark.get("inline-size")).toBe("var(--size-avatar-row)");
    expect(mark.get("block-size")).toBe("var(--size-avatar-row)");
  });

  it("changes no font weight, so the current item does not reflow its label", () => {
    expect(rule(".vps-sidebar__item[data-current]").has("font-weight")).toBe(false);
  });
});

describe("PLT-65 Sidebar truncation", () => {
  it("cuts a long label with an ellipsis and keeps the whole label in the markup and title", () => {
    const label = rule(".vps-sidebar__label");
    expect(label.get("overflow")).toBe("hidden");
    expect(label.get("text-overflow")).toBe("ellipsis");
    expect(label.get("white-space")).toBe("nowrap");
    expect(label.get("min-inline-size")).toBe("0");
    const html = markup(sidebar);
    expect(html).toContain(
      `<span class="vps-sidebar__label" title="${full}">${full}</span>`,
    );
  });

  it("does not shorten the accessible name", () => {
    const html = markup(sidebar);
    expect(html).not.toMatch(/aria-label="[^"]*…/);
    expect(html).not.toContain("...");
  });

  it("lets the item shrink so the count and action keep their place", () => {
    expect(rule(".vps-sidebar__item").get("min-inline-size")).toBe("0");
    expect(rule(".vps-sidebar__count").get("flex")).toBe("none");
  });
});

describe("PLT-65 Sidebar sections", () => {
  it("is a heading holding a button with aria-expanded and aria-controls", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/<h2 class="vps-sidebar__heading"><button/);
    expect(html).toMatch(/aria-expanded="true"/);
    const controls = /aria-controls="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(controls).not.toBe("");
    expect(html).toContain(`id="${controls}"`);
  });

  it("starts closed with defaultExpanded false, and open otherwise", () => {
    const html = markup(sidebar);
    expect(count(html, /aria-expanded="true"/g)).toBe(1);
    expect(count(html, /aria-expanded="false"/g)).toBe(2);
    // the two false ones are the closed Finance section and the switcher's menu
  });

  it("can be controlled", () => {
    const html = markup(
      <Sidebar aria-label="C">
        <SidebarSection
          title="Delivery"
          isExpanded={false}
          onExpandedChange={() => undefined}
        >
          <SidebarItem href="#/p" label="Projects" icon={FolderKanban} />
        </SidebarSection>
      </Sidebar>,
    );
    expect(html).toContain('aria-expanded="false"');
  });

  it("turns its chevron within motion.fast and swaps it under reduced motion", () => {
    expect(rule(".vps-sidebar__chevron-down").get("transition")).toBe(
      "transform var(--motion-fast) var(--motion-easing-standard)",
    );
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.vps-sidebar__chevron-down[\s\S]*transform: none/);
    expect(reduced).toMatch(/transition: none/);
    expect(reduced).toMatch(/\.vps-sidebar__chevron-right\s*\{\s*display: inline-flex/);
  });

  it("is a muted 12 px label (§13.4)", () => {
    const button = rule(".vps-sidebar__section-button");
    expect(button.get("color")).toBe("var(--color-text-muted)");
    expect(button.get("font-size")).toBe("var(--type-label-size)");
  });
});

describe("PLT-65 Sidebar switcher", () => {
  it("is a button that has a menu, named by the visible name, closed at first", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/<button[^>]*aria-haspopup="true"[^>]*aria-expanded="false"/);
    expect(html).toContain("Vulto Professional Services");
    expect(html).not.toContain('role="menu"');
    // The mark is decoration; the name comes from the label.
    expect(html).toMatch(/vps-sidebar__mark" aria-hidden="true">VP</);
  });

  it("is built on the PLT-64 menu", () => {
    expect(read("Sidebar", "tsx")).toMatch(/from "\.\/Menu"/);
    expect(read("Sidebar", "tsx")).toMatch(/<MenuTrigger/);
  });
});

describe("PLT-65 Sidebar item action", () => {
  it("is an icon button beside the link, never inside it, with a name", () => {
    const html = markup(sidebar);
    expect(html).toMatch(/<button[^>]*aria-label="New project"/);
    const link = /<a [^>]*href="#\/projects"[^>]*>[\s\S]*?<\/a>/.exec(html)?.[0] ?? "";
    expect(link).not.toContain("<button");
  });

  it("shows on hover and focus-within, and stays in the tab order while hidden", () => {
    expect(rule(".vps-sidebar__action").get("opacity")).toBe("0");
    expect(css).toMatch(/\.vps-sidebar__row:focus-within \.vps-sidebar__action/);
    expect(css).toMatch(/\.vps-sidebar__row:hover \.vps-sidebar__action/);
    // Hidden by opacity, not by display or visibility, so Tab still reaches it.
    expect(rule(".vps-sidebar__action").has("display")).toBe(true);
    expect(rule(".vps-sidebar__action").get("display")).toBe("inline-flex");
    expect(rule(".vps-sidebar__action").has("visibility")).toBe(false);
  });

  it("is always shown where there is no hover", () => {
    expect(css).toMatch(
      /@media \(hover: none\)\s*\{\s*\.vps-sidebar__action\s*\{\s*opacity: 1/,
    );
  });
});

describe("PLT-65 Sidebar states and targets", () => {
  it("keeps the focus ring inside the item, because the scrolling body clips outside it", () => {
    const focus = rule(".vps-sidebar__item[data-focus-visible]");
    expect(focus.get("outline")).toBe("var(--focus-ring)");
    expect(focus.get("outline-offset")).toBe("calc(var(--focus-ring-offset) * -1)");
  });

  it("uses neutral hover and pressed fills", () => {
    expect(rule(".vps-sidebar__item[data-hovered]").get("--vps-sidebar-bg")).toBe(
      "var(--color-bg-hover)",
    );
    expect(rule(".vps-sidebar__item[data-pressed]").get("--vps-sidebar-bg")).toBe(
      "var(--color-bg-pressed)",
    );
  });

  it("gives touch screens the 44 px target (§8)", () => {
    expect(css).toMatch(
      /@media \(pointer: coarse\)\s*\{[^}]*\.vps-sidebar__item[^}]*min-block-size: var\(--size-touch\)/,
    );
  });

  it("stops the transitions under reduced motion", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.vps-sidebar__item[\s\S]*transition: none/);
  });
});

describe("PLT-65 Sidebar exports", () => {
  it("exports the five components from @vps/ui", () => {
    for (const component of [
      Sidebar,
      SidebarItem,
      SidebarSubItem,
      SidebarSection,
      SidebarSwitcher,
    ]) {
      expect(component).toBeTypeOf("function");
    }
  });
});

describe("PLT-108 Sidebar footer", () => {
  it("renders the optional footer below the body and omits it when not provided", () => {
    expect(markup(sidebar)).not.toContain("vps-sidebar__footer");

    const withFooter = markup(
      <Sidebar aria-label="Primary" footer={<a href="#/help">Help</a>}>
        <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} />
      </Sidebar>,
    );
    const bodyIndex = withFooter.indexOf("vps-sidebar__body");
    const footerIndex = withFooter.indexOf("vps-sidebar__footer");
    expect(footerIndex).toBeGreaterThan(bodyIndex);
    expect(withFooter).toContain('href="#/help"');
    expect(rule(".vps-sidebar__footer").get("flex")).toBe("none");
    // No line above the footer (§22.3).
    expect([...rule(".vps-sidebar__footer").keys()].join(" ")).not.toContain("border");
  });
});
