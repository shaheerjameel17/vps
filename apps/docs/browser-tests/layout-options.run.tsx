// Real-browser checks of layout a consumer used to override (Linear PLT-153), of a list in a
// panel card (PLT-157), of the title edited in place (PLT-135) and of a text link's hidden words (PLT-152).
import { cleanup, render, screen, within } from "@testing-library/react";
import { List, ListRow, ObjectPage, PanelSection, TextLink } from "@vps/ui";
import { userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import { DocsBoard, FluidBoard } from "../src/BoardColumn";
import { DocsProvider } from "../src/DocsProvider";
import { PeekOverLongList } from "../src/PeekPanel";

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

const box = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};
const widths = (root: Element) =>
  [...root.querySelectorAll(".vps-board-column")].map(
    (column) => column.getBoundingClientRect().width,
  );

describe("Board (PLT-153)", () => {
  it("fits five fluid columns of equal width in 1200 px, with full titles", () => {
    render(<FluidBoard />, { wrapper: DocsProvider });
    const board = screen.getByRole("group", { name: "Fluid board" });
    expect(board.getBoundingClientRect().width).toBe(1200);
    expect(board.scrollWidth).toBe(board.clientWidth);
    const [first = 0, ...rest] = widths(board);
    expect(rest).toHaveLength(4);
    for (const width of rest) expect(width).toBeCloseTo(first, 0);
    const titles = [...board.querySelectorAll<HTMLElement>(".vps-board-card__title")];
    const line = Number.parseFloat(getComputedStyle(titles[0] as Element).lineHeight);
    // At least one title needs a third line, or this shows nothing.
    expect(Math.max(...titles.map((title) => title.offsetHeight))).toBeGreaterThan(
      line * 2.5,
    );
    for (const title of titles) {
      expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight + 1);
    }
  });

  it("stops shrinking at three quarters of a fixed column and then scrolls", () => {
    render(
      <div style={{ inlineSize: 600 }}>
        <DocsBoard columnSizing="fluid" />
      </div>,
      { wrapper: DocsProvider },
    );
    const board = screen.getByRole("group", { name: "Delivery tasks" });
    expect(widths(board)).toEqual([210, 210, 210, 210]);
    expect(board.scrollWidth).toBeGreaterThan(board.clientWidth);
  });

  it("keeps fixed columns and two-line titles unless asked", () => {
    render(<DocsBoard />, { wrapper: DocsProvider });
    const board = screen.getByRole("group", { name: "Delivery tasks" });
    expect(widths(board)).toEqual([280, 280, 280, 280]);
    const title = board.querySelector(".vps-board-card__title") as Element;
    expect(getComputedStyle(title).webkitLineClamp).toBe("2");
  });
});

describe("PeekPanel docked to the window (PLT-153)", () => {
  it("keeps the window's height and its place while a long list scrolls", async () => {
    render(<PeekOverLongList />, { wrapper: DocsProvider });
    const peek = await screen.findByRole("dialog");
    const before = box(peek);
    expect(before.y).toBe(8);
    expect(before.height).toBe(window.innerHeight - 16);
    expect(document.documentElement.scrollHeight).toBeGreaterThan(window.innerHeight);

    window.scrollTo(0, 400);
    expect(window.scrollY).toBe(400);
    expect(box(peek)).toEqual(before);

    const body = within(peek).getByRole("group");
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    body.scrollTop = 200;
    expect(body.scrollTop).toBe(200);
    expect(window.scrollY).toBe(400);
  });
});

describe("Panel section (PLT-157)", () => {
  it("gives a list in a card the card's own fill", () => {
    render(
      <PanelSection title="Relations">
        <List aria-label="Relations">
          <ListRow id="a" title="Run the dry-run" />
        </List>
      </PanelSection>,
    );
    const list = screen.getByRole("grid", { name: "Relations" });
    const card = list.closest(".vps-panel-section") as Element;
    expect(getComputedStyle(list).backgroundColor).toBe(
      getComputedStyle(card).backgroundColor,
    );
  });
});

describe("ObjectPage title (PLT-135)", () => {
  const long =
    "Reconcile the third quarter timesheets against the signed statement of work for Northwind, and send the client a summary of every difference";

  it.each([["Harbour audit"], [long]])(
    "does not move when %s is edited",
    async (title) => {
      const below = <p data-testid="below">Below</p>;
      const page = (editable: boolean) => (
        <ObjectPage
          title={title}
          onTitleChange={editable ? () => {} : undefined}
          description={below}
        />
      );
      const { rerender } = render(page(false));
      const heading = () => screen.getByRole("heading", { level: 1 });
      const plain = box(heading());
      const text = box(screen.getByTestId("below"));

      rerender(page(true));
      expect(box(heading())).toEqual(plain);
      expect(box(screen.getByTestId("below"))).toEqual(text);

      await userEvent.click(within(heading()).getByRole("button"));
      const field = within(heading()).getByRole("textbox");
      expect(document.activeElement).toBe(field);
      expect(box(heading())).toEqual(plain);
      expect(box(screen.getByTestId("below"))).toEqual(text);
      expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight);
      // The field reaches past the column by its padding, on both sides.
      expect(field.getBoundingClientRect().width).toBe(plain.width + 16);
    },
  );
});

describe("Text link (PLT-152)", () => {
  it("keeps its hidden words inside a scroller", () => {
    const page = (isExternal: boolean) => (
      <div style={{ blockSize: 100, overflow: "auto" }}>
        <div style={{ blockSize: 5000 }} />
        <TextLink href="https://example.com" isExternal={isExternal}>
          Terms
        </TextLink>
      </div>
    );
    const { rerender } = render(page(false));
    const without = document.documentElement.scrollHeight;
    rerender(page(true));
    expect(document.documentElement.scrollHeight).toBe(without);
  });
});
