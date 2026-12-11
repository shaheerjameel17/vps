// AppShell and PageHeader patterns (Linear PLT-50; ENG-006 §14.2, §14.5, §15.3, §19.2, §19.5,
// §19.7; ADR-013). Verifies landmarks, skip link, inset panel tokens, 44 px top bar and
// hairline-free tab bar, breadcrumb aria-current, favourite aria-pressed, logical RTL CSS,
// responsive overlay collapse, and contrast in both themes.
import {
  AppShell,
  AppShellSidebarToggle,
  Button,
  Inbox,
  MenuItem,
  PageHeader,
  Sidebar,
  SidebarItem,
  SidebarSwitcher,
} from "@vps/ui";
import { resolvedDensities, resolvedThemes } from "@vps/ui/internal";
import {
  appShellCollapseWidth,
  contrastRatio,
  markContrastMinimum,
  textContrastMinimum,
} from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { provided } from "./provided";

const directory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const sheet = (name: string) =>
  readFileSync(join(directory, name), "utf8").replaceAll(/\/\*[\s\S]*?\*\//g, "");

function rule(css: string, selector: string): Map<string, string> {
  for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    if (
      selectors
        .split(",")
        .map((one) => one.trim().replaceAll(/\s+/g, " "))
        .includes(selector)
    ) {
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

const shellCss = sheet("AppShell.css");
const headerCss = sheet("PageHeader.css");

const sampleSidebar = (
  <Sidebar
    aria-label="Primary"
    header={
      <SidebarSwitcher label="Vulto" mark="V">
        <MenuItem id="settings">Settings</MenuItem>
      </SidebarSwitcher>
    }
  >
    <SidebarItem href="#/inbox" label="Inbox" icon={Inbox} isCurrent />
  </Sidebar>
);

const sampleHeader = (
  <PageHeader
    breadcrumb={[
      { id: "clients", label: "Clients", href: "#/clients" },
      { id: "audit", label: "Q4 Platform Audit" },
    ]}
    defaultFavourite={false}
    menu={<MenuItem id="rename">Rename</MenuItem>}
    actions={<Button variant="primary">New task</Button>}
    tabs={[
      { id: "overview", label: "Overview" },
      { id: "tasks", label: "Tasks", count: 14 },
    ]}
    defaultSelectedTabKey="tasks"
  />
);

describe("PLT-50 AppShell markup and landmarks (ENG-006 §14.2, §19.5)", () => {
  const html = renderToStaticMarkup(
    provided(
      <AppShell
        sidebar={sampleSidebar}
        header={sampleHeader}
        mainLabel="Q4 Platform Audit"
      >
        <p>Body content</p>
      </AppShell>,
    ),
  );

  it("renders skip-to-content link first, pointing at the main landmark id", () => {
    const skipMatch = html.match(
      /<a[^>]*href="#([^"]+)"[^>]*class="vps-app-shell__skip"[^>]*>Skip to content<\/a>/,
    );
    expect(skipMatch).not.toBeNull();
    const targetId = skipMatch?.[1] ?? "";
    expect(targetId).toBeTruthy();
    expect(html).toContain(`<main id="${targetId}"`);
    // Skip link appears before <nav>, <header>, and <main>.
    expect(html.indexOf("vps-app-shell__skip")).toBeLessThan(html.indexOf("<nav"));
    expect(html.indexOf("<nav")).toBeLessThan(html.indexOf("<header"));
    expect(html.indexOf("<header")).toBeLessThan(html.indexOf("<main"));
  });

  it("renders nav, header (outside main) and main landmarks", () => {
    expect(html).toContain('<nav class="vps-sidebar" aria-label="Primary">');
    expect(html).toContain('<header class="vps-page-header">');
    expect(html).toContain('class="vps-app-shell__main"');
    expect(html).toContain('aria-label="Q4 Platform Audit"');
  });

  it("collapses sidebar to overlay mode and shows the header toggle button", () => {
    const overlayHtml = renderToStaticMarkup(
      provided(
        <AppShell sidebar={sampleSidebar} header={sampleHeader} sidebarMode="overlay">
          <p>Body content</p>
        </AppShell>,
      ),
    );
    expect(overlayHtml).toContain('data-sidebar-mode="overlay"');
    expect(overlayHtml).toContain('aria-hidden="true"');
    expect(overlayHtml).toContain('aria-label="Open navigation"');
    expect(overlayHtml).toContain('aria-expanded="false"');
  });

  it("renders AppShellSidebarToggle only when inside an overlay AppShell", () => {
    const outside = renderToStaticMarkup(provided(<AppShellSidebarToggle />));
    expect(outside).toBe("");

    const docked = renderToStaticMarkup(
      provided(
        <AppShell sidebar={sampleSidebar} sidebarMode="docked">
          <AppShellSidebarToggle />
        </AppShell>,
      ),
    );
    expect(docked).not.toContain('aria-label="Open navigation"');

    const overlay = renderToStaticMarkup(
      provided(
        <AppShell sidebar={sampleSidebar} sidebarMode="overlay">
          <AppShellSidebarToggle />
        </AppShell>,
      ),
    );
    expect(overlay).toContain('aria-label="Open navigation"');
  });

  it("derives the collapse width from size.nav.sidebar + size.overlay.dialog-md", () => {
    expect(appShellCollapseWidth).toBe(800);
  });
});

describe("PLT-50 PageHeader markup and accessibility (ENG-006 §13.4, §15.3)", () => {
  const html = renderToStaticMarkup(provided(sampleHeader));

  it("renders a labelled breadcrumb nav with aria-current='page' on the last item", () => {
    expect(html).toContain(
      '<nav class="vps-breadcrumb vps-page-header__breadcrumb" aria-label="Breadcrumb">',
    );
    expect(html).toContain('href="#/clients"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Q4 Platform Audit");
  });

  it("renders the favourite toggle with accessible name and aria-pressed state", () => {
    expect(html).toContain('aria-label="Favourite"');
    expect(html).toContain('aria-pressed="false"');

    const pressed = renderToStaticMarkup(
      provided(<PageHeader breadcrumb={[{ label: "Inbox" }]} isFavourite />),
    );
    expect(pressed).toContain('aria-pressed="true"');
  });

  it("renders the overflow menu trigger and pill tabs when provided", () => {
    expect(html).toContain('aria-label="More actions"');
    expect(html).toContain('aria-haspopup="true"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('class="vps-page-header__tabbar"');
  });

  it("omits the tab bar when neither tabs nor tabBarActions are given", () => {
    const topOnly = renderToStaticMarkup(
      provided(<PageHeader breadcrumb={[{ label: "DEL-142" }]} />),
    );
    expect(topOnly).not.toContain("vps-page-header__tabbar");
    expect(topOnly).not.toContain('aria-label="Favourite"');
    expect(topOnly).not.toContain('aria-label="More actions"');
  });
});

describe("PLT-50 CSS tokens, spacing rhythm and logical RTL properties", () => {
  it("inset panel uses space.8, radius.panel (14), border.subtle hairline and elevation.1 (ENG-006 §14.2)", () => {
    const wrap = rule(shellCss, ".vps-app-shell__content-wrap");
    expect(wrap.get("padding-block")).toBe("var(--space-8)");
    expect(wrap.get("padding-inline-end")).toBe("var(--space-8)");
    expect(wrap.get("padding-inline-start")).toBe("0");

    const panel = rule(shellCss, ".vps-app-shell__panel");
    expect(panel.get("background")).toBe("var(--color-bg-surface)");
    expect(panel.get("border")).toBe(
      "var(--border-width-default) solid var(--color-border-subtle)",
    );
    expect(panel.get("border-radius")).toBe("var(--radius-panel)");
    expect(panel.get("box-shadow")).toBe("var(--elevation-1)");

    const main = rule(shellCss, ".vps-app-shell__main");
    expect(main.get("padding")).toBe("var(--space-8)");
  });

  it("PageHeader top bar is 44 px with bottom hairline; tab bar uses size.tabbar with NO hairline (ENG-006 §15.3)", () => {
    const top = rule(headerCss, ".vps-page-header__top");
    expect(top.get("min-block-size")).toBe("var(--size-topbar)");
    expect(top.get("padding-inline-start")).toBe("var(--space-20)");
    expect(top.get("padding-inline-end")).toBe("var(--space-8)");
    expect(top.get("border-block-end")).toBe(
      "var(--border-width-default) solid var(--color-border-subtle)",
    );

    const tabbar = rule(headerCss, ".vps-page-header__tabbar");
    expect(tabbar.get("min-block-size")).toBe("var(--size-tabbar)");
    expect(tabbar.get("padding-inline-start")).toBe("var(--space-20)");
    expect(tabbar.get("padding-inline-end")).toBe("var(--space-8)");
    expect(tabbar.get("border-block-end")).toBeUndefined();
    expect(tabbar.get("border-bottom")).toBeUndefined();
  });

  it("supports both densities via size.tabbar (44 Comfortable / 32 Compact) and fixed 44 px top bar", () => {
    expect(resolvedDensities.comfortable["size.tabbar"]).toBe("44px");
    expect(resolvedDensities.compact["size.tabbar"]).toBe("32px");
    expect(resolvedDensities.comfortable["size.touch"]).toBe("44px");
    expect(resolvedDensities.compact["size.touch"]).toBe("44px");
  });

  it("uses logical CSS properties only (no physical left/right padding, margin or borders)", () => {
    for (const [name, css] of [
      ["AppShell.css", shellCss],
      ["PageHeader.css", headerCss],
    ] as const) {
      expect(css, name).not.toMatch(
        /\b(padding|margin|border)-(left|right)\b|\b(left|right)\s*:/i,
      );
    }
  });

  it("meets WCAG AA contrast in both Light and Dark themes for skip link, breadcrumb and favourite star", () => {
    for (const theme of ["light", "dark"] as const) {
      const tokens: Record<string, string> = resolvedThemes[theme];
      const get = (key: string) => tokens[`color.${key}`] ?? "";
      // Skip link text on bg.overlay
      expect(
        contrastRatio(get("text.primary"), get("bg.overlay")),
        `${theme} skip link`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
      // Breadcrumb current & ancestor text on bg.surface
      expect(
        contrastRatio(get("text.primary"), get("bg.surface")),
        `${theme} breadcrumb current`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
      expect(
        contrastRatio(get("text.muted"), get("bg.surface")),
        `${theme} breadcrumb ancestor`,
      ).toBeGreaterThanOrEqual(textContrastMinimum);
      // Favourite star active icon on bg.surface and bg.hover
      expect(
        contrastRatio(get("status.attention.icon"), get("bg.surface")),
        `${theme} favourite star on surface`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
      expect(
        contrastRatio(get("status.attention.icon"), get("bg.hover")),
        `${theme} favourite star on hover`,
      ).toBeGreaterThanOrEqual(markContrastMinimum);
    }
  });
});
