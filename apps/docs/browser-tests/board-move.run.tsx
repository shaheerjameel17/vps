// PLT-131: cards move with a real mouse, which only a browser has. The keyboard, the refused
// move and the announcements are in the stories of Components / Board column.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { MovableBoard } from "../src/BoardColumn";
import { DocsProvider } from "../src/DocsProvider";

afterEach(cleanup);

const card = (name: RegExp) => screen.getByRole("row", { name });
const cardsIn = (name: RegExp) =>
  within(screen.getByRole("group", { name }))
    .queryAllByRole("row")
    .map((row) => row.getAttribute("aria-label")?.split(" ")[0]);

describe("Board move with a mouse (PLT-131)", () => {
  it("drops a card over another, and gives it focus in its new place", async () => {
    const onMove = vi.fn();
    render(<MovableBoard onMove={onMove} />, { wrapper: DocsProvider });
    await userEvent.dragAndDrop(card(/^NWH-131 /), card(/^FIN-088 /), {
      targetPosition: { x: 60, y: 6 },
    });
    await waitFor(() => expect(onMove).toHaveBeenCalledWith("t1", "in_progress", 1));
    await waitFor(() =>
      expect(cardsIn(/^In progress/)).toEqual(["PLN-217", "NWH-131", "FIN-088"]),
    );
    await waitFor(() => expect(document.activeElement).toBe(card(/^NWH-131 /)));
  });

  it("takes card after card, also into a column that has none", async () => {
    const onMove = vi.fn();
    render(<MovableBoard onMove={onMove} />, { wrapper: DocsProvider });
    const empty = screen.getByRole("group", { name: /^In review, 0/ });
    await userEvent.dragAndDrop(card(/^NWH-131 /), empty);
    await waitFor(() => expect(onMove).toHaveBeenLastCalledWith("t1", "in_review", 0));
    await waitFor(() => expect(cardsIn(/^In review/)).toEqual(["NWH-131"]));
    await userEvent.dragAndDrop(card(/^OPS-301 /), card(/^NWH-131 /), {
      targetPosition: { x: 60, y: 6 },
    });
    await waitFor(() => expect(onMove).toHaveBeenLastCalledWith("t3", "in_review", 0));
    await waitFor(() => expect(cardsIn(/^In review/)).toEqual(["OPS-301", "NWH-131"]));
  });

  it("leaves a refused card where it was", async () => {
    const onMove = vi.fn(() => false);
    render(<MovableBoard onMove={onMove} />, { wrapper: DocsProvider });
    const before = cardsIn(/^Todo/);
    await userEvent.dragAndDrop(card(/^NWH-131 /), card(/^NWH-140 /));
    await waitFor(() => expect(onMove).toHaveBeenCalledOnce());
    await waitFor(() => expect(document.activeElement).toBe(card(/^NWH-131 /)));
    expect(cardsIn(/^Todo/)).toEqual(before);
    expect(cardsIn(/^Done/)).toEqual(["NWH-140"]);
  });

  it("does not offer a column that canMove leaves out", async () => {
    const onMove = vi.fn();
    render(<MovableBoard onMove={onMove} />, { wrapper: DocsProvider });
    // HBR-042 is blocked, so Done does not take it.
    await userEvent.dragAndDrop(card(/^HBR-042 /), card(/^NWH-140 /));
    await waitFor(() =>
      expect(card(/^HBR-042 /).hasAttribute("data-dragging")).toBe(false),
    );
    expect(onMove).not.toHaveBeenCalled();
  });
});
