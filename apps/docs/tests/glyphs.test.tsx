// The Task status icon and the Priority icon of PLT-58 (Linear ENG-006 §18).
import {
  priorities,
  PriorityIcon,
  taskStatuses,
  TaskStatusIcon,
  type Priority,
  type TaskStatus,
} from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tokenNameOf } from "../src/glyph-data";
import { IconsPage } from "../src/Icons";

const status = (value: TaskStatus, props: object = {}) =>
  renderToStaticMarkup(<TaskStatusIcon status={value} {...props} />);
const priority = (value: Priority, props: object = {}) =>
  renderToStaticMarkup(<PriorityIcon priority={value} {...props} />);

/** The shapes only: the markup without the colours. */
const shape = (markup: string) => markup.replaceAll(/var\(--[\w-]+\)/g, "colour");

/** The token names a glyph paints with, in order, without repeats. */
const tokensOf = (markup: string) => [
  ...new Set(
    [...markup.matchAll(/(?:fill|stroke)="(var\(--color-[\w-]+\))"/g)].map(([, ref]) =>
      tokenNameOf(ref ?? ""),
    ),
  ),
];

/** The colour a glyph paints with, given values for the tokens. */
const painted = (markup: string, values: Record<string, string>) =>
  tokensOf(markup).map((name) => values[name]);

const light: Record<string, string> = resolvedThemes.light;

describe("PLT-58 task status icon", () => {
  it("takes exactly the six DOM-005 §4 statuses", () => {
    expect(taskStatuses).toEqual([
      "backlog",
      "todo",
      "in_progress",
      "in_review",
      "done",
      "cancelled",
    ]);
  });

  it("renders every status, and each one has its own shape", () => {
    const shapes = taskStatuses.map((value) => shape(status(value)));
    for (const [index, value] of taskStatuses.entries()) {
      expect(status(value), value).toContain(`data-status="${value}"`);
      expect(shapes[index], value).toMatch(/<(path|circle)/);
    }
    expect(new Set(shapes).size).toBe(taskStatuses.length);
  });

  it("draws backlog dashed, todo plain, and the fills by how far along they are", () => {
    expect(status("backlog")).not.toContain("<circle");
    expect(status("backlog").match(/A6 6/g)).toHaveLength(8);
    expect(status("todo")).toContain("<circle");
    expect(status("todo")).not.toContain("<path");
    expect(status("in_progress")).toContain('d="M8 8V5A3 3 0 0 1 8 11Z"');
    expect(status("in_review")).toContain('d="M8 8V5A3 3 0 1 1 5 8Z"');
    expect(status("done")).toContain("M5 8.25");
    expect(status("cancelled")).toContain("M5.75 5.75");
  });

  it("uses the ENG-006 §18.2 colour tokens", () => {
    expect(tokensOf(status("backlog"))).toEqual(["color.icon.muted"]);
    expect(tokensOf(status("todo"))).toEqual(["color.icon.muted"]);
    expect(tokensOf(status("in_progress"))).toEqual(["color.status.attention.icon"]);
    expect(tokensOf(status("in_review"))).toEqual(["color.status.info.icon"]);
    expect(tokensOf(status("done"))).toEqual([
      "color.status.success.icon",
      "color.icon.inverse",
    ]);
    expect(tokensOf(status("cancelled"))).toEqual([
      "color.icon.muted",
      "color.icon.inverse",
    ]);
  });

  it("labels each status, and a label replaces the default", () => {
    expect(status("backlog")).toContain('aria-label="Status: Backlog"');
    expect(status("todo")).toContain('aria-label="Status: Todo"');
    expect(status("in_progress")).toContain('aria-label="Status: In progress"');
    expect(status("in_review")).toContain('aria-label="Status: In review"');
    expect(status("done")).toContain('aria-label="Status: Done"');
    expect(status("cancelled")).toContain('aria-label="Status: Cancelled"');
    expect(status("done")).toContain('role="img"');
    expect(status("done", { label: "Status: Shipped" })).toContain(
      'aria-label="Status: Shipped"',
    );
  });

  it("hides a decorative glyph from assistive technology", () => {
    const markup = status("done", { decorative: true });
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toContain("aria-label");
    expect(markup).not.toContain("role=");
  });

  it("is drawn at the icon size tokens, and the outline at the stroke token", () => {
    expect(status("todo")).toContain("width:var(--size-icon-md)");
    expect(status("todo", { size: "sm" })).toContain("width:var(--size-icon-sm)");
    expect(status("todo", { size: "lg" })).toContain("height:var(--size-icon-lg)");
    expect(status("todo")).toContain('stroke-width="var(--icon-stroke)"');
    expect(status("done")).toContain('stroke-width="var(--icon-stroke)"');
    expect(priority("none")).toContain('stroke-width="var(--icon-stroke)"');
  });

  it("follows a changed token value", () => {
    const before = painted(status("in_review"), light);
    const after = painted(status("in_review"), {
      ...light,
      "color.status.info.icon": light["color.status.danger.icon"] ?? "",
    });
    expect(before).toEqual([light["color.status.info.icon"]]);
    expect(after).toEqual([light["color.status.danger.icon"]]);
    expect(after).not.toEqual(before);
  });
});

describe("PLT-58 priority icon", () => {
  it("takes exactly urgent, high, medium, low and none", () => {
    expect(priorities).toEqual(["urgent", "high", "medium", "low", "none"]);
  });

  it("renders every priority, and each one has its own shape", () => {
    const shapes = priorities.map((value) => shape(priority(value)));
    for (const value of priorities) {
      expect(priority(value), value).toContain(`data-priority="${value}"`);
    }
    expect(new Set(shapes).size).toBe(priorities.length);
  });

  it("draws urgent as a square with a mark, bars as 3, 2 or 1 filled, none as dashes", () => {
    expect(priority("urgent")).toContain('rx="3"');
    expect(priority("urgent")).toContain("<circle");
    for (const [value, filled] of [
      ["high", 3],
      ["medium", 2],
      ["low", 1],
    ] as const) {
      const markup = priority(value);
      expect(markup.match(/<rect/g), value).toHaveLength(3);
      expect(
        markup.match(/fill="var\(--color-icon-default\)"/g) ?? [],
        value,
      ).toHaveLength(filled);
      expect(markup.match(/fill="var\(--color-icon-muted\)"/g) ?? [], value).toHaveLength(
        3 - filled,
      );
    }
    expect(priority("none")).not.toContain("<rect");
    expect(priority("none")).toContain("M2 8H5M6.5 8H9.5M11 8H14");
  });

  it("uses the ENG-006 §18.3 colour tokens", () => {
    expect(tokensOf(priority("urgent"))).toEqual([
      "color.status.warning.icon",
      "color.icon.inverse",
    ]);
    expect(tokensOf(priority("high"))).toEqual(["color.icon.default"]);
    expect(tokensOf(priority("medium"))).toEqual([
      "color.icon.default",
      "color.icon.muted",
    ]);
    expect(tokensOf(priority("low"))).toEqual(["color.icon.default", "color.icon.muted"]);
    expect(tokensOf(priority("none"))).toEqual(["color.icon.muted"]);
  });

  it("labels each priority, and a label replaces the default", () => {
    for (const [value, name] of [
      ["urgent", "Urgent"],
      ["high", "High"],
      ["medium", "Medium"],
      ["low", "Low"],
      ["none", "None"],
    ] as const) {
      expect(priority(value)).toContain(`aria-label="Priority: ${name}"`);
    }
    expect(priority("high", { label: "Priority: P1" })).toContain(
      'aria-label="Priority: P1"',
    );
  });

  it("hides a decorative glyph from assistive technology", () => {
    const markup = priority("urgent", { decorative: true });
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toContain("aria-label");
    expect(markup).not.toContain("role=");
  });

  it("is drawn at the icon size tokens", () => {
    expect(priority("low")).toContain("width:var(--size-icon-md)");
    expect(priority("low", { size: "lg" })).toContain("width:var(--size-icon-lg)");
  });

  it("follows a changed token value", () => {
    const changed = {
      ...light,
      "color.icon.muted": light["color.icon.inverse"] ?? "",
    };
    expect(painted(priority("medium"), light)).toEqual([
      light["color.icon.default"],
      light["color.icon.muted"],
    ]);
    expect(painted(priority("medium"), changed)).toEqual([
      light["color.icon.default"],
      light["color.icon.inverse"],
    ]);
  });
});

describe("PLT-58 Custom glyphs section", () => {
  const markup = renderToStaticMarkup(<IconsPage />);

  it("shows every status and every priority with its name and tokens", () => {
    for (const value of taskStatuses) {
      expect(markup).toContain(`data-glyph="status:${value}"`);
      expect(markup).toContain(`aria-label="Status: ${tokenLabel(value)}"`);
    }
    for (const value of priorities) {
      expect(markup).toContain(`data-glyph="priority:${value}"`);
    }
    expect(markup).toContain("color.status.attention.icon");
    expect(markup).toContain("color.status.warning.icon");
    expect(markup).toContain("color.icon.inverse");
  });

  it("shows each glyph at sm, md and lg", () => {
    const row = markup.slice(markup.indexOf('data-glyph="status:done"'));
    const cells = row.slice(0, row.indexOf("</tr>"));
    for (const name of ["sm", "md", "lg"]) {
      expect(cells).toContain(`width:var(--size-icon-${name})`);
    }
  });
});

function tokenLabel(value: TaskStatus): string {
  return value === "in_progress"
    ? "In progress"
    : value === "in_review"
      ? "In review"
      : value[0]?.toUpperCase() + value.slice(1);
}
