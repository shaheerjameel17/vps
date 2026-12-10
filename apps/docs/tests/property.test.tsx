// The Property list and Property row of PLT-70 (Linear ENG-006 §6, §8, §13.4, §14, §16). The
// stylesheet is read as text and markup comes from the server renderer. Opening the menu, the
// choice, focus return and the tab order are walked through by the stories' play functions in
// a browser (ADR-013 §4); the axe run covers every story in all four appearance combinations.
import { day } from "../src/day";
import {
  Avatar,
  DateChip,
  emptyValueMark,
  emptyValueName,
  LabelChip,
  PropertyList,
  PropertyRow,
} from "@vps/ui";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const directory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const css = readFileSync(join(directory, "PropertyRow.css"), "utf8").replaceAll(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function rule(selector: string): Map<string, string> {
  for (const [, selectors = "", body = ""] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    if (
      selectors
        .split(",")
        .map((one) => one.trim())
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

const options = [
  { id: "a", label: "Ayesha Khan" },
  { id: "b", label: "Ada Lovelace" },
];

describe("Property list markup", () => {
  const html = renderToStaticMarkup(
    <PropertyList aria-label="Task properties">
      <PropertyRow label="Project" value="Harbour audit" />
      <PropertyRow
        label="Assignee"
        value="Ayesha Khan"
        leading={<Avatar name="Ayesha Khan" decorative />}
        options={options}
        selectedKey="a"
      />
      <PropertyRow label="Estimate" />
    </PropertyList>,
  );

  it("is a description list: a dl of rows, each with one dt and one dd", () => {
    expect(html.startsWith("<dl")).toBe(true);
    expect(html).toContain('aria-label="Task properties"');
    expect(html.match(/<dt/g)).toHaveLength(3);
    expect(html.match(/<dd/g)).toHaveLength(3);
    expect(html.match(/<div class="vps-property-row"/g)).toHaveLength(3);
    // Each row's div holds the dt then the dd, and nothing else.
    for (const [, inner] of html.matchAll(
      /<div class="vps-property-row"[^>]*>([\s\S]*?)<\/dd><\/div>/g,
    )) {
      expect(inner).toMatch(/^<dt[\s\S]*<\/dt><dd/);
    }
  });

  it("labels each dt with its text and a title", () => {
    expect(html).toMatch(
      /<dt class="vps-property-row__label" title="Project">Project<\/dt>/,
    );
  });

  it("has no button or focus stop in a read-only row", () => {
    const readOnly = renderToStaticMarkup(
      <PropertyList aria-label="p">
        <PropertyRow label="Project" value="Harbour audit" />
      </PropertyList>,
    );
    expect(readOnly).not.toContain("<button");
    expect(readOnly).not.toContain("tabindex");
    expect(readOnly).not.toContain("data-editable");
    expect(readOnly).toContain("Harbour audit");
  });

  it("makes an editable value one button named by the label and the value", () => {
    expect(html).toMatch(/<button[^>]*aria-label="Assignee: Ayesha Khan"/);
    expect(html).toContain("data-editable");
    expect(html).toMatch(/<button[^>]*aria-haspopup="(menu|true)"/);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"/);
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it("hides the avatar beside the name, so the name is not read twice", () => {
    expect(html).toMatch(/<span class="vps-property-row__leading" aria-hidden="true">/);
  });

  it("shows a dash to the eye and None to a screen reader for an empty value", () => {
    expect(html).toContain(
      `<span class="vps-property-row__text" aria-hidden="true">${emptyValueMark}</span>`,
    );
    expect(html).toContain(
      `<span class="vps-property-row__none">${emptyValueName}</span>`,
    );
    expect(emptyValueMark).toBe("—");
    expect(emptyValueName).toBe("None");
  });

  it("names an empty editable value Label: None", () => {
    const empty = renderToStaticMarkup(
      <PropertyList aria-label="p">
        <PropertyRow label="Estimate" options={options} />
      </PropertyList>,
    );
    expect(empty).toMatch(/<button[^>]*aria-label="Estimate: None"/);
  });

  it("names a chip value by valueText", () => {
    const chips = renderToStaticMarkup(
      <PropertyList aria-label="p">
        <PropertyRow label="Due date" valueText="11 Dec" options={options}>
          <DateChip date={day("2026-12-11")} today={day("2026-12-09")} />
        </PropertyRow>
        <PropertyRow label="Labels" valueText="Finance" options={options}>
          <LabelChip color="7">Finance</LabelChip>
        </PropertyRow>
      </PropertyList>,
    );
    expect(chips).toMatch(/aria-label="Due date: 11 Dec"/);
    expect(chips).toMatch(/aria-label="Labels: Finance"/);
    expect(chips).toContain("vps-date-chip");
    expect(chips).toContain("vps-label-chip");
  });

  it("keeps the whole text in a title, so a cut value loses nothing", () => {
    const long = "Prepare the utilisation summary for the Monday leadership review";
    const truncated = renderToStaticMarkup(
      <PropertyList aria-label="p">
        <PropertyRow label="Project" value={long} />
      </PropertyList>,
    );
    expect(truncated).toContain(`title="${long}"`);
    expect(truncated).toContain(`>${long}</span>`);
  });
});

describe("Property row styles", () => {
  it("fixes the label column at 120, derived from tokens (64 + 48 + 8), and does not shrink it", () => {
    expect(rule(".vps-property-list").get("--vps-property-label-width")).toBe(
      "calc(var(--space-64) + var(--space-48) + var(--space-8))",
    );
    const label = rule(".vps-property-row__label");
    expect(label.get("inline-size")).toBe("var(--vps-property-label-width)");
    expect(label.get("flex")).toBe("none");
    expect(label.get("color")).toBe("var(--color-text-muted)");
  });

  it("lets the value take the rest and truncate, never wrap", () => {
    expect(rule(".vps-property-row__value").get("min-inline-size")).toBe("0");
    const text = rule(".vps-property-row__text");
    expect(text.get("text-overflow")).toBe("ellipsis");
    expect(text.get("white-space")).toBe("nowrap");
    expect(text.get("min-inline-size")).toBe("0");
  });

  it("gives the editable value a hover fill, a pressed fill and a focus ring, with no chevron", () => {
    expect(css).toMatch(
      /\[data-hovered\][^{]*\{[^}]*--vps-property-bg:\s*var\(--color-bg-hover\)/,
    );
    expect(css).toMatch(
      /\[data-pressed\][^{]*\{[^}]*--vps-property-bg:\s*var\(--color-bg-pressed\)/,
    );
    expect(css).toMatch(
      /\[data-focus-visible\][^{]*\{[^}]*outline:\s*var\(--focus-ring\)/,
    );
    expect(css).not.toMatch(/chevron/i);
  });

  it("is a control tall, and the touch size on a coarse pointer", () => {
    expect(rule(".vps-property-row__editable").get("min-block-size")).toBe(
      "var(--size-control-md)",
    );
    expect(css).toMatch(/pointer:\s*coarse[\s\S]*var\(--size-touch\)/);
  });

  it("uses no accent", () => {
    expect(css).not.toMatch(/accent/);
  });

  it("hides None from the eye without removing it from the accessibility tree", () => {
    const none = rule(".vps-property-row__none");
    expect(none.get("clip-path")).toBe("inset(50%)");
    expect(css).not.toMatch(/display:\s*none|visibility:\s*hidden/);
  });
});
