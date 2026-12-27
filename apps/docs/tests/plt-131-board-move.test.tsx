// @vitest-environment jsdom
// PLT-131: what a board says about moving cards. The moves themselves are in the stories of
// Components / Board column and in browser-tests/board-move.run.tsx.
import { Board, BoardCard, BoardColumn } from "@vps/ui";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

const board = (props: { onMove?: () => void; isDisabled?: boolean }) => (
  <Board aria-label="Tasks" {...(props.onMove && { onMove: props.onMove })}>
    <BoardColumn status="todo">
      <BoardCard
        id="t1"
        taskKey="NWH-131"
        title="Draft the plan"
        status="todo"
        isDisabled={props.isDisabled ?? false}
      />
    </BoardColumn>
    <BoardColumn status="done">{[]}</BoardColumn>
  </Board>
);

const description = () =>
  (screen.getByRole("row").getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ");

describe("PLT-131 Board onMove", () => {
  it("says how to move a card, with the key of the platform", () => {
    const { unmount } = render(
      provided(board({ onMove: () => undefined }), { platform: "mac" }),
    );
    expect(description()).toContain("Press Option and Enter to move");
    unmount();
    render(provided(board({ onMove: () => undefined }), { platform: "other" }));
    expect(description()).toContain("Press Alt and Enter to move");
  });

  it("does not say it for a disabled card, or on a board without onMove", () => {
    const { unmount } = render(
      provided(board({ onMove: () => undefined, isDisabled: true })),
    );
    expect(description()).not.toContain("to move");
    unmount();
    render(provided(board({})));
    expect(description()).not.toContain("to move");
  });

  it("changes nothing on a board without onMove", () => {
    render(provided(board({})));
    const card = screen.getByRole("row");
    expect(card.getAttribute("draggable")).toBeNull();
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("grid")).toHaveLength(1);
  });
});
