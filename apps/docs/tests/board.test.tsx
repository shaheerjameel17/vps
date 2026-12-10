// The Board column and Board card of PLT-77 (Linear ENG-006 §6, §8, §14.2, §16 items 1 and 9;
// PLT-36). Stylesheets are read as text and checked rule by rule, markup comes from the server
// renderer, and the arrow keys, the one tab stop, the nearest card and the clamped title as a
// browser lays them out are walked through by the stories' play functions (ADR-013 §4).
import { day } from "../src/day";
import { Board, BoardCard, BoardColumn } from "@vps/ui";
import { boardCardDescription, boardColumnName, formatDuration } from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(
    fileURLToPath(new URL("../../../packages/ui/src/components", import.meta.url)),
    "Board.css",
  ),
  "utf8",
).replaceAll(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of the rules whose selector is exactly this one. */
function declarations(selector: string): string {
  const bodies = [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)]
    .filter(([, selectors = ""]) =>
      selectors.split(",").some((one) => one.trim() === selector),
    )
    .map(([, , body = ""]) => body);
  if (bodies.length === 0) throw new Error(`No rule for ${selector}`);
  return bodies.join("").replaceAll(/\s+/g, " ");
}

describe("PLT-77 names and words", () => {
  it("names a column by its name and count", () => {
    expect(boardColumnName("Todo", 4)).toBe("Todo, 4 tasks");
    expect(boardColumnName("Done", 1)).toBe("Done, 1 task");
    expect(boardColumnName("In review", 0)).toBe("In review, 0 tasks");
  });

  it("writes an estimate from whole minutes", () => {
    const estimates = [45, 60, 90, 360].map((minutes) => formatDuration(minutes));
    expect(estimates).toEqual(["45 m", "1 h", "1 h 30 m", "6 h"]);
  });

  it("describes only what a card has", () => {
    expect(boardCardDescription({ status: "backlog" })).toBe("Backlog");
  });

  it("gives a closed task's due date no urgency", () => {
    const dueDate = day("2026-12-01");
    const describeOn = (status: "todo" | "done" | "cancelled") =>
      boardCardDescription({ status, dueDate }, { today: day("2026-12-09") });
    expect(describeOn("todo")).toContain("overdue");
    expect(describeOn("done")).toBe("Done. Due 1 Dec");
    expect(describeOn("cancelled")).toBe("Cancelled. Due 1 Dec");
  });
});

describe("PLT-77 markup", () => {
  const markup = renderToStaticMarkup(
    <Board aria-label="Tasks">
      <BoardColumn status="todo" onAdd={() => undefined}>
        <BoardCard id="a" taskKey="NWH-1" title="First" status="todo" />
      </BoardColumn>
      <BoardColumn status="done" onAdd={() => undefined} />
    </Board>,
  );

  it("is a named group of named columns", () => {
    expect(markup).toContain('aria-label="Tasks"');
    expect(markup).toContain('aria-label="Todo, 1 task"');
    expect(markup).toContain('aria-label="Done, 0 tasks"');
  });

  it("has no menu button without a menu, and a ghost + only in the empty column", () => {
    expect(markup).not.toContain("column options");
    expect(markup).toContain('aria-label="Add the first task to Done"');
    expect(markup).not.toContain('aria-label="Add the first task to Todo"');
  });
});

describe("PLT-77 stylesheet", () => {
  it("clamps the title at two lines", () => {
    const title = declarations(".vps-board-card__title");
    expect(title).toContain("-webkit-line-clamp: 2");
    expect(title).toContain("overflow: hidden");
  });

  it("wraps chips and keeps each inside the card", () => {
    expect(declarations(".vps-board-card__chips")).toContain("flex-wrap: wrap");
    expect(declarations(".vps-board-card__chips > *")).toContain("max-inline-size: 100%");
  });

  it("takes the column width from its token", () => {
    expect(declarations(".vps-board-column")).toContain(
      "min-inline-size: var(--size-column-board)",
    );
  });

  it("draws the current card neutral, without the accent", () => {
    const current = declarations(".vps-board-card[data-current]");
    expect(current).toContain("var(--color-bg-pressed)");
    expect(current).toContain("var(--color-border-field)");
    expect(css).not.toContain("--color-accent");
  });

  it("has hover, pressed, focus and disabled states", () => {
    for (const state of ["hovered", "pressed", "focus-visible", "disabled"]) {
      expect(declarations(`.vps-board-card[data-${state}]`)).not.toBe("");
    }
    for (const state of ["hovered", "pressed", "focus-visible"]) {
      expect(declarations(`.vps-board-column__ghost[data-${state}]`)).not.toBe("");
    }
  });
});
