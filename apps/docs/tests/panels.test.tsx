// The Panel section, Side panel and Peek panel of PLT-76 (Linear ENG-006 §5, §7, §8, §14.2,
// §16 item 6; PRD-008 §5; ADR-013). The stylesheets are read as text and markup comes from the
// server renderer. Toggling, focus, Escape, J and K and the disabled ends are walked through by
// the stories' play functions in a browser (ADR-013 §4); the axe run covers every story in all
// four appearance combinations.
import {
  PanelSection,
  PanelStack,
  PanelToggle,
  PeekPanel,
  SidePanel,
  SidePanelProvider,
} from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import {
  contrastRatio,
  markContrastMinimum,
  peekKeys,
  textContrastMinimum,
} from "@vps/ui/internal";
import {
  firstRuleDeclarations as rule,
  readComponentCss as sheet,
  ruleDeclarations,
} from "./css";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const section = sheet("PanelSection.css");
const side = sheet("SidePanel.css");
const peek = sheet("PeekPanel.css");

/** The first `<tag>` that matches, so attributes can be checked in any order. */
function tag(html: string, pattern: RegExp): string {
  const found = html.match(/<[a-z][^>]*>/g)?.find((one) => pattern.test(one));
  if (!found) throw new Error(`No tag matches ${pattern}`);
  return found;
}
const attribute = (element: string, name: string) =>
  element.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

describe("Panel section markup", () => {
  const html = renderToStaticMarkup(
    <PanelStack>
      <PanelSection title="Labels" add={{ label: "Add label", onAction: () => {} }}>
        Finance
      </PanelSection>
      <PanelSection title="Sub-tasks" defaultExpanded={false}>
        None
      </PanelSection>
    </PanelStack>,
  );

  it("puts the title button in a heading and wires it to the body", () => {
    expect(html).toMatch(/<h2[^>]*><button[^>]*slot="trigger"/);
    const toggle = tag(html, /vps-panel-section__toggle/);
    expect(attribute(toggle, "aria-expanded")).toBe("true");
    const controls = attribute(toggle, "aria-controls");
    expect(controls).toBeTruthy();
    expect(attribute(tag(html, new RegExp(`id="${controls}"`)), "role")).toBe("group");
  });

  it("gives the + its own name, outside the title button", () => {
    const add = tag(html, /aria-label="Add label"/);
    expect(add.startsWith("<button")).toBe(true);
    // The title button closes, and its heading, before the + starts.
    expect(html.indexOf("</h2>")).toBeLessThan(html.indexOf(add));
  });

  it("marks a section that starts closed", () => {
    const toggles = html.match(/<button[^>]*vps-panel-section__toggle[^>]*>/g) ?? [];
    expect(toggles).toHaveLength(2);
    expect(attribute(toggles[1] ?? "", "aria-expanded")).toBe("false");
    expect(html.match(/hidden/g)?.length).toBeGreaterThan(0);
  });
});

describe("Side panel and Panel toggle markup", () => {
  const render = (defaultOpen: boolean) =>
    renderToStaticMarkup(
      <SidePanelProvider defaultOpen={defaultOpen}>
        <PanelToggle />
        <SidePanel aria-label="Task details">
          <PanelSection title="Properties">p</PanelSection>
        </SidePanel>
      </SidePanelProvider>,
    );

  it("is a named complementary landmark", () => {
    const aside = tag(render(true), /^<aside/);
    expect(attribute(aside, "aria-label")).toBe("Task details");
    expect(aside).not.toContain("inert");
  });

  it("points the toggle at the panel and says whether it is open", () => {
    for (const open of [true, false]) {
      const html = render(open);
      const toggle = tag(html, /aria-label="Side panel"/);
      expect(attribute(toggle, "aria-expanded")).toBe(String(open));
      expect(attribute(toggle, "aria-controls")).toBe(
        attribute(tag(html, /^<aside/), "id"),
      );
    }
  });

  it("shows the open toggle with a neutral fill and no visible outline, in or out of a toolbar (§22.1)", () => {
    expect(tag(render(true), /aria-label="Side panel"/)).toContain("data-panel-toggle");
    const open = ruleDeclarations(
      sheet("SidePanel"),
      '.vps-button[data-panel-toggle][aria-expanded="true"]',
      { stripMedia: true },
    );
    expect(open.get("--vps-button-bg")).toBe("var(--color-bg-pressed)");
    expect(open.get("--vps-button-text")).toBe("var(--color-text-primary)");
    expect(open.get("--vps-button-border")).toBe("var(--vps-toggle-border)");
    expect(open.get("--vps-toggle-border")).toBe("transparent");
  });

  it("makes a closed panel inert", () => {
    expect(tag(render(false), /^<aside/)).toContain("inert");
  });

  it("throws outside a provider", () => {
    expect(() => renderToStaticMarkup(<PanelToggle />)).toThrow(/SidePanelProvider/);
  });
});

describe("Peek panel markup", () => {
  const crumbs = [{ label: "Harbour audit", href: "#a" }, { label: "Reconcile" }];
  const html = renderToStaticMarkup(
    <PeekPanel
      defaultOpen
      breadcrumb={crumbs}
      onNext={() => {}}
      onPrevious={() => {}}
      isPreviousDisabled
    >
      Body
    </PeekPanel>,
  );

  it("is a non-modal dialog named by the item shown", () => {
    const dialog = tag(html, /role="dialog"/);
    expect(attribute(dialog, "aria-modal")).toBe("false");
    expect(attribute(dialog, "aria-label")).toBe("Reconcile");
    expect(attribute(dialog, "tabindex")).toBe("-1");
    expect(html).not.toContain("data-ismodal");
    expect(html).not.toContain("scrim");
  });

  it("has a breadcrumb nav with the current item as aria-current='location'", () => {
    expect(attribute(tag(html, /^<nav/), "aria-label")).toBe("Peek breadcrumb");
    const current = tag(html, /aria-current="location"/);
    expect(current).toContain("vps-breadcrumb__link");
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(tag(html, /href="#a"/)).toContain("vps-breadcrumb__link");
  });

  it("names every header button, disables previous at the start", () => {
    for (const name of ["Previous", "Next", "Close"]) {
      expect(tag(html, new RegExp(`aria-label="${name}"`)).startsWith("<button")).toBe(
        true,
      );
    }
    expect(tag(html, /aria-label="Previous"/)).toContain("disabled");
    expect(tag(html, /aria-label="Next"/)).not.toContain("disabled");
  });

  it("makes the body a named tab stop", () => {
    const bodyTag = tag(html, /vps-peek__body/);
    expect(attribute(bodyTag, "tabindex")).toBe("0");
    expect(attribute(bodyTag, "role")).toBe("group");
    expect(attribute(bodyTag, "aria-label")).toBe("Reconcile, details");
  });

  it("leaves out previous and next without handlers, and nothing is drawn closed", () => {
    const plain = renderToStaticMarkup(
      <PeekPanel defaultOpen breadcrumb={crumbs}>
        b
      </PeekPanel>,
    );
    expect(plain).not.toContain('aria-label="Previous"');
    expect(renderToStaticMarkup(<PeekPanel breadcrumb={crumbs}>b</PeekPanel>)).toBe("");
  });

  it("uses the PRD-008 list keys: K previous, J next, Esc close", () => {
    expect(peekKeys).toEqual({ previous: "K", next: "J", close: "Esc" });
  });
});

describe("PLT-76 styles", () => {
  it("draws a section as a §22.5 card: bg.subtle, a border.subtle hairline and no shadow", () => {
    const card = rule(section, ".vps-panel-section");
    expect(card.get("background")).toBe("var(--color-bg-subtle)");
    expect(card.get("border")).toContain("var(--color-border-subtle)");
    expect(card.get("border-radius")).toBe("var(--radius-panel)");
    expect(section).not.toContain("box-shadow");
    const title = rule(section, ".vps-panel-section__toggle");
    expect(title.get("color")).toBe("var(--color-text-muted)");
    expect(title.get("font-size")).toBe("var(--type-label-size)");
    expect(title.get("font-weight")).toBe("var(--type-label-weight)");
    expect(rule(section, ".vps-panel-stack").get("gap")).toBe("var(--space-8)");
  });

  it("draws the peek as an opaque overlay card at the inline end", () => {
    const card = rule(peek, ".vps-peek");
    expect(card.get("background")).toBe("var(--color-bg-overlay)");
    expect(card.get("border-radius")).toBe("var(--radius-panel)");
    expect(card.get("box-shadow")).toBe("var(--elevation-1)");
    expect(card.get("inline-size")).toBe("var(--size-panel-peek)");
    expect(card.get("inset-inline-end")).toBe("var(--space-8)");
    expect(peek).not.toMatch(/scrim|backdrop-filter|blur/);
  });

  it("takes the panel width from the token and scrolls on its own", () => {
    expect(rule(side, ".vps-side-panel[data-open]").get("inline-size")).toBe(
      "var(--size-panel-properties)",
    );
    expect(rule(side, ".vps-side-panel").get("visibility")).toBe("hidden");
    expect(rule(side, ".vps-side-panel__scroll").get("overflow-y")).toBe("auto");
  });

  it("changes only opacity over time with reduced motion", () => {
    const reduced = side.slice(side.indexOf("prefers-reduced-motion"));
    expect(reduced).toMatch(/inline-size var\(--motion-instant\)/);
    expect(reduced).not.toMatch(/inline-size var\(--motion-fast/);
    expect(section.slice(section.indexOf("prefers-reduced-motion"))).toContain(
      "transform: none",
    );
    expect(side).toContain("var(--motion-fast)");
  });

  it("uses no accent", () => {
    for (const css of [section, side, peek]) expect(css).not.toMatch(/accent/);
  });

  it("shows a focus ring on every control it styles", () => {
    expect(
      rule(section, ".vps-panel-section__toggle[data-focus-visible]").get("outline"),
    ).toBe("var(--focus-ring)");
    expect(
      rule(sheet("Breadcrumb.css"), ".vps-breadcrumb__link[data-focus-visible]").get(
        "outline",
      ),
    ).toBe("var(--focus-ring)");
    expect(rule(peek, ".vps-peek:focus-visible").get("outline")).toBe(
      "var(--focus-ring)",
    );
    expect(rule(peek, ".vps-peek__body:focus-visible").get("outline")).toBe(
      "var(--focus-ring)",
    );
  });
});

// Every text, icon, focus ring and state pair these components draw (§8). The card's
// hairlines are decoration (§14.1). A disabled previous or next button is exempt (§3.2).
const text = (name: string, foreground: string, background: string) =>
  [name, foreground, background, textContrastMinimum] as const;
const mark = (name: string, foreground: string, background: string) =>
  [name, foreground, background, markContrastMinimum] as const;

const pairs = [
  text("section title on the card", "text.primary", "bg.surface"),
  text("section title on hover", "text.primary", "bg.hover"),
  text("section title on pressed", "text.primary", "bg.pressed"),
  text("section body on the card", "text.primary", "bg.surface"),
  text("section muted text on the card", "text.muted", "bg.surface"),
  mark("chevron on the card", "icon.muted", "bg.surface"),
  mark("chevron on hover", "icon.muted", "bg.hover"),
  mark("chevron on pressed", "icon.muted", "bg.pressed"),
  mark("focus ring on the card", "focus.ring", "bg.surface"),
  mark("focus ring on hover", "focus.ring", "bg.hover"),
  mark("focus ring on the canvas", "focus.ring", "bg.canvas"),
  // The + is a ghost icon button on the card; the toggle is a secondary one in the tab bar.
  mark("+ icon on the card", "text.primary", "bg.surface"),
  mark("+ icon on hover", "text.primary", "bg.hover"),
  mark("+ icon on pressed", "text.primary", "bg.pressed"),
  mark("panel toggle icon on the canvas", "text.primary", "bg.canvas"),
  text("breadcrumb ancestor on the peek", "text.muted", "bg.overlay"),
  text("breadcrumb ancestor hovered", "text.primary", "bg.overlay"),
  text("breadcrumb current item", "text.primary", "bg.overlay"),
  mark("breadcrumb separator", "icon.muted", "bg.overlay"),
  text("peek body", "text.primary", "bg.overlay"),
  text("peek muted body text", "text.muted", "bg.overlay"),
  mark("peek header icons", "text.primary", "bg.overlay"),
  mark("peek header icons on hover", "text.primary", "bg.hover"),
  mark("peek header icons on pressed", "text.primary", "bg.pressed"),
  mark("focus ring on the peek", "focus.ring", "bg.overlay"),
] as const;

describe.each(["light", "dark"] as const)("PLT-76 contrast, %s", (theme) => {
  it.each(pairs)("%s", (_, foreground, background, minimum) => {
    const tokens = resolvedThemes[theme] as Record<string, string>;
    expect(
      contrastRatio(
        tokens[`color.${foreground}`] as string,
        tokens[`color.${background}`] as string,
      ),
    ).toBeGreaterThanOrEqual(minimum);
  });
});
