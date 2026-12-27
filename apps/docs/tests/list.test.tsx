// Avatar, List with its ListRow, and GroupBand of PLT-69 (Linear ENG-006 §5, §6, §8, §13, §14,
// §15, §16). Stylesheets are read as text and checked rule by rule, and markup comes from the
// server renderer. Arrow keys, Home and End, Space, Shift ranges, Enter and the disclosure are
// walked through by the stories' play functions in a browser (ADR-013 §4); the axe run covers
// every story in all four appearance combinations.
import { Avatar, AvatarGroup, GroupBand, List, ListRow } from "@vps/ui";
import {
  avatarColor,
  avatarColorCount,
  avatarInitials,
  overflowText,
} from "@vps/ui/internal";
import { readComponentCss as read, ruleDeclarations } from "./css";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

describe("Avatar initials and colour", () => {
  it("takes the first letter of the first and last word", () => {
    expect(avatarInitials("William Morris")).toBe("WM");
    expect(avatarInitials("ada")).toBe("A");
    expect(avatarInitials("Ada King Lovelace")).toBe("AL");
    expect(avatarInitials("  (Ada)  Lovelace ")).toBe("AL");
    expect(avatarInitials("Ada Lovelace", 1)).toBe("A");
    expect(avatarInitials("")).toBe("?");
  });

  it("gives the same name the same colour, in range, whatever the case or spacing", () => {
    const colour = avatarColor("Ada Lovelace");
    expect(avatarColor("Ada Lovelace")).toBe(colour);
    expect(avatarColor("  ada   lovelace ")).toBe(colour);
    expect(colour).toBeGreaterThanOrEqual(1);
    expect(colour).toBeLessThanOrEqual(avatarColorCount);
    expect(avatarColorCount).toBe(10);
  });

  it("spreads a set of names over every categorical colour", () => {
    const names = [
      "Luca Romano",
      "Grace Hopper",
      "Tomás Silva",
      "Lena Fischer",
      "Mei Tanaka",
      "Wei Ming",
      "William Morris",
      "Marie Curie",
      "Ada Lovelace",
      "Priya Raman",
    ];
    expect(new Set(names.map(avatarColor)).size).toBe(10);
  });

  it("is an image named by the person, with the initials hidden", () => {
    const html = renderToStaticMarkup(<Avatar name="William Morris" size="md" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="William Morris"');
    expect(html).toMatch(/aria-hidden="true"[^>]*>WM</);
    expect(html).toContain(`data-color="${avatarColor("William Morris")}"`);
  });

  it("can be decorative, with no name", () => {
    const html = renderToStaticMarkup(<Avatar name="Ada Lovelace" decorative />);
    expect(html).not.toContain("aria-label");
    expect(html).not.toContain('role="img"');
    expect(html).toContain("AL");
  });

  it("shows one letter at the smallest size", () => {
    expect(renderToStaticMarkup(<Avatar name="Ada Lovelace" size="xs" />)).not.toContain(
      ">AL<",
    );
  });
});

describe("AvatarGroup", () => {
  const people = [
    "Ada Lovelace",
    "Grace Hopper",
    "Alan Turing",
    "Marie Curie",
    "Wei Ming",
  ].map((name) => ({ name }));

  it("is a named group that shows up to the maximum and counts the rest", () => {
    const html = renderToStaticMarkup(
      <AvatarGroup aria-label="Assignees" people={people} />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Assignees"');
    expect(html).toContain('aria-label="Ada Lovelace"');
    expect(html).toContain('aria-label="Alan Turing"');
    expect(html).not.toContain('aria-label="Marie Curie"');
    expect(html).toContain('aria-label="2 more"');
    expect(html).toContain("+2");
    expect(html).toContain("Marie Curie, Wei Ming");
  });

  it("has no overflow when everyone fits", () => {
    const html = renderToStaticMarkup(
      <AvatarGroup aria-label="Assignees" people={people.slice(0, 2)} />,
    );
    expect(html).not.toContain("more");
  });

  it("caps the visible count at 99+", () => {
    expect(overflowText(7)).toBe("+7");
    expect(overflowText(100)).toBe("99+");
  });
});

describe("Avatar styles", () => {
  const css = read("Avatar.css");
  it("sizes the circle from tokens and trims the text box to centre the capitals", () => {
    expect(css).toContain("--vps-avatar-size: var(--size-avatar-row)");
    expect(css).toContain("text-box: trim-both cap alphabetic");
    expect(css).toContain("border-radius: var(--radius-pill)");
  });
  it("has a solid fill for each of the ten colours, with white initials (§22.4)", () => {
    for (let n = 1; n <= 10; n += 1) {
      expect(css).toContain(`--vps-avatar-fill: var(--color-avatar-${n})`);
    }
    expect(css).toMatch(/\.vps-avatar \{[^}]*color: var\(--color-avatar-on\)/);
    expect(css).not.toMatch(/data-cat|vps-cat/);
  });
  it("draws no border and no ring, on an avatar or on the +N (§22.4)", () => {
    expect(css).toMatch(/\.vps-avatar \{[^}]*border: 0;/);
    // The one exception is the seat nobody has yet: its dashed circle is the mark (§23.2).
    const unfilled = /^\.vps-avatar\[data-unfilled\] \{[^}]*\}/gm;
    expect(css.match(unfilled)).toHaveLength(1);
    expect(css.match(unfilled)?.[0]).toMatch(
      /border: var\(--border-width-dashed\) dashed/,
    );
    expect(
      css.replace(unfilled, "").match(/^\s*border(?!-radius)[\w-]*:/gm),
    ).toHaveLength(1);
    expect(css).not.toMatch(/box-shadow|outline/);
    expect(css).toMatch(
      /\.vps-avatar--overflow \{[^}]*--vps-avatar-fill: var\(--color-bg-pressed\);[^}]*color: var\(--color-text-secondary\)/,
    );
  });
});

const rows = (
  <List aria-label="Tasks" selectionMode="multiple" defaultSelectedKeys={new Set(["a"])}>
    <GroupBand label="In progress" count={2} glyph={<span>g</span>}>
      <ListRow id="a" title="First task" meta={<span>NWH-1</span>} />
      <ListRow id="b" title="Second task" isCurrent trailing={<span>t</span>} />
    </GroupBand>
    <GroupBand label="Todo" count={1} defaultExpanded={false}>
      <ListRow id="c" title="Hidden task" />
    </GroupBand>
    <ListRow id="d" title="Off-band task" isDisabled />
  </List>
);

describe("List markup", () => {
  const html = renderToStaticMarkup(rows);
  it("is a grid with rows", () => {
    expect(html).toContain('role="grid"');
    expect(html).toContain('aria-label="Tasks"');
    expect(html).toContain('role="row"');
    expect(html).toContain('aria-multiselectable="true"');
  });
  it("marks the checked row with aria-selected", () => {
    expect(html).toMatch(/aria-selected="true"[^>]*>[\s\S]*?First task/);
  });
  it("names each row's checkbox after its title", () => {
    expect(html).toContain('aria-label="Select First task"');
  });
  it("gives the full title to the accessible name and to a title attribute", () => {
    expect(html).toMatch(/title="First task"/);
  });
  it("marks a disabled row", () => {
    expect(html).toMatch(/aria-disabled="true"/);
  });
  it("shows a band as a heading around a button that is wired as a disclosure", () => {
    expect(html).toMatch(
      /<h3[^>]*><button[^>]*aria-expanded="true"[^>]*aria-controls="[^"]+"/,
    );
    expect(html).toMatch(/aria-expanded="false"/);
  });
  it("leaves the rows of a collapsed band out", () => {
    expect(html).toContain("Second task");
    expect(html).not.toContain("Hidden task");
  });
  it("points aria-controls at the band's group of rows", () => {
    const controls = html.match(/aria-controls="([^"]+)"/)?.[1] ?? "";
    expect(controls).not.toBe("");
    expect(html).toContain(`id="${controls}"`);
  });
});

describe("GroupBand", () => {
  it("honours a controlled state and a heading level", () => {
    const html = renderToStaticMarkup(
      <List aria-label="Tasks">
        <GroupBand label="Todo" count={1} isExpanded={false} headingLevel={2}>
          <ListRow id="x" title="Task" />
        </GroupBand>
      </List>,
    );
    expect(html).toContain("<h2");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain(">Task<");
  });

  it("can stick to the top of a scrolling list", () => {
    const html = renderToStaticMarkup(
      <List aria-label="Tasks">
        <GroupBand label="Todo" count={1} isSticky>
          <ListRow id="x" title="Task" />
        </GroupBand>
      </List>,
    );
    expect(html).toContain("data-sticky");
    const css = read("GroupBand.css");
    expect(css).toMatch(/\[data-sticky\][^{]*\{[^}]*position:\s*sticky/);
  });
});

describe("List and GroupBand styles", () => {
  const list = read("List.css");
  const band = read("GroupBand.css");
  it("sets the row height from the row tokens, so Compact follows the density", () => {
    expect(list).toContain("var(--size-row-default)");
    expect(band).toContain("var(--size-row-group)");
  });
  it("shows the current row with a neutral fill, no visible outline and no accent (§22.1)", () => {
    const current = ruleDeclarations(list, ".vps-list-row[data-current]", {
      stripMedia: true,
    });
    expect([...current]).toEqual([["--vps-row-bg", "var(--color-bg-pressed)"]]);
    // The row's own transparent border stays, so an outline that returns moves nothing.
    const row = ruleDeclarations(list, ".vps-list-row", { stripMedia: true });
    expect(row.get("border")).toBe(
      "var(--border-width-default) solid var(--vps-row-border)",
    );
    expect(row.get("--vps-row-border")).toBe("transparent");
    expect(list).not.toMatch(/accent/);
    expect(band).not.toMatch(/accent/);
  });
  it("keeps the field stroke on a row that is both checked and current (§22.1)", () => {
    const both = ruleDeclarations(list, ".vps-list-row[data-selected][data-current]", {
      stripMedia: true,
    });
    expect(both.get("--vps-row-border")).toBe("var(--color-border-field)");
  });
  it("shows a checked row with the selected fill and stroke", () => {
    expect(list).toContain("var(--color-bg-selected)");
    expect(list).toContain("var(--color-border-selected)");
  });
  it("cuts long titles with an ellipsis", () => {
    expect(list).toContain("text-overflow: ellipsis");
    expect(list).toContain("white-space: nowrap");
  });
  it("swaps the chevron for the reduced-motion choice instead of turning it", () => {
    expect(band).toContain("prefers-reduced-motion");
  });
  it("raises the target to the touch size on a coarse pointer", () => {
    expect(list).toMatch(/pointer:\s*coarse[\s\S]*var\(--size-touch\)/);
  });
});
