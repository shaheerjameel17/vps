// Patterns: Object page and Peek (Linear ENG-006 §7, §13.4, §14.2, §15.2, §15.3, §16.6,
// §19.5, §19.7; ADR-013; PLT-53). Verifies landmarks, heading hierarchy, reading-column
// tokens and spacing rhythm, logical RTL CSS, stacked narrow layout, non-modal PeekPanel
// markup, and fixture integrity. Interactive keyboard and focus flows are tested by the
// Storybook play functions in ObjectPage.stories.tsx and PeekPattern.stories.tsx.
import {
  ObjectPage,
  ObjectPageSection,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
} from "@vps/ui";
import { objectPageStackWidth, peekKeys } from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RealisticObjectPage } from "../src/ObjectPage";
import { studioObjectTasks } from "../src/object-page-data";
import { ListWithPeekDemo } from "../src/PeekPattern";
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
        body
          .split(";")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const colon = line.indexOf(":");
            return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
          }),
      );
    }
  }
  return new Map();
}

describe("PLT-53 ObjectPage markup and landmarks", () => {
  it("renders h1 for the object title, h2 for sections, and a named complementary panel", () => {
    const html = renderToStaticMarkup(
      provided(
        <ObjectPage
          title="Migrate client billing export"
          description={<p>Replace the single-currency CSV export.</p>}
          panelLabel="Task properties"
          panelId="task-props-panel"
          panel={
            <PanelStack>
              <PanelSection title="Properties">
                <PropertyList aria-label="Task properties">
                  <PropertyRow label="Status" value="In progress" />
                </PropertyList>
              </PanelSection>
            </PanelStack>
          }
        >
          <ObjectPageSection title="Comments">
            <p>First comment</p>
          </ObjectPageSection>
        </ObjectPage>,
      ),
    );

    expect(html).toContain(
      '<h1 class="vps-object-page__title">Migrate client billing export</h1>',
    );
    expect(html).toContain('<h2 class="vps-object-page__section-title">Comments</h2>');
    expect(html).toContain(
      '<aside id="task-props-panel" class="vps-object-page__panel" aria-label="Task properties" data-open="">',
    );
    expect(html).not.toContain(
      'id="task-props-panel" class="vps-object-page__panel" aria-label="Task properties" inert=""',
    );
  });

  it("hides the properties panel with inert while keeping the reading column rendered", () => {
    const html = renderToStaticMarkup(
      provided(
        <ObjectPage
          title="Billing audit"
          isPanelOpen={false}
          panelLabel="Task properties"
          panel={<div>Panel content</div>}
        >
          <ObjectPageSection title="Activity">
            <p>Activity body</p>
          </ObjectPageSection>
        </ObjectPage>,
      ),
    );

    expect(html).toContain('<h1 class="vps-object-page__title">Billing audit</h1>');
    expect(html).toContain('aria-label="Task properties" inert=""');
    expect(html).not.toContain('data-panel-open=""');
  });

  it("supports stacked panelLayout and defines the 720 px responsive threshold", () => {
    const html = renderToStaticMarkup(
      provided(
        <ObjectPage
          title="Stacked layout"
          panelLayout="stacked"
          panel={<div>Panel content</div>}
        />,
      ),
    );

    expect(html).toContain('data-panel-layout="stacked"');
    expect(objectPageStackWidth).toBe(720);
  });

  it("renders RealisticObjectPage with Properties, Labels, Project, Relations and disabled composer", () => {
    const html = renderToStaticMarkup(
      provided(<RealisticObjectPage withShell={false} />),
    );

    expect(html).toContain("Properties");
    expect(html).toContain("Labels");
    expect(html).toContain("Project");
    expect(html).toContain("Relations");
    expect(html).toContain("Comments and activity");
    expect(html).toContain('aria-label="Task properties"');
    expect(html).toContain('aria-label="Properties panel"');
  });
});

describe("PLT-53 ObjectPage stylesheet tokens and logical RTL properties", () => {
  const css = sheet("ObjectPage.css");

  it("sets reading column max width to 760 via tokens and centres it", () => {
    const reading = rule(css, ".vps-object-page__reading");
    expect(reading.get("max-inline-size")).toBe(
      "calc(var(--size-overlay-dialog-lg) + var(--space-40))",
    );
    const main = rule(css, ".vps-object-page__main");
    expect(main.get("justify-content")).toBe("center");
  });

  it("uses ENG-006 §15.2 type/reading and §15.3 spacing rhythm tokens", () => {
    const desc = rule(css, ".vps-object-page__description");
    expect(desc.get("margin-block-start")).toBe("var(--space-8)");
    expect(desc.get("font-size")).toBe("var(--type-reading-size)");
    expect(desc.get("line-height")).toBe("var(--type-reading-line-height)");

    const sections = rule(css, ".vps-object-page__sections");
    expect(sections.get("margin-block-start")).toBe("var(--space-32)");
    expect(sections.get("gap")).toBe("var(--space-32)");

    const section = rule(css, ".vps-object-page__section");
    expect(section.get("gap")).toBe("var(--space-12)");
  });

  it("uses size.panel.properties (320) and logical properties only (no physical left/right)", () => {
    const panelOpen = rule(css, ".vps-object-page__panel[data-open]");
    expect(panelOpen.get("inline-size")).toBe("var(--size-panel-properties)");
    expect(css).not.toMatch(/\b(margin|padding|border|inset)-(left|right)\b/);
    expect(sheet("PeekPanel.css")).not.toMatch(
      /\b(margin|padding|border|inset)-(left|right)\b/,
    );
  });
});

describe("PLT-53 Peek pattern markup and keyboard contract", () => {
  it("renders non-modal PeekPanel beside the interactive task list", () => {
    const html = renderToStaticMarkup(
      provided(<ListWithPeekDemo initialPeekIndex={0} withShell={false} />),
    );

    const firstTask = studioObjectTasks[0];
    expect(firstTask).toBeDefined();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="false"');
    expect(html).toContain(`aria-label="${firstTask?.title ?? ""}"`);
    expect(html).toContain('aria-label="Open full page"');
    expect(html).toContain('aria-label="Close"');
    expect(peekKeys).toEqual({ previous: "K", next: "J", close: "Esc" });
  });
});
