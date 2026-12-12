// Real-browser interaction test for CommandPalette typing, filtering, and Enter execution
// (Linear PLT-116, audit A-28; ENG-006 §14.3, §19.5).
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { CommandPalette, MenuItem, VultoProvider } from "@vps/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-modal-open");
});

describe("ENG-006 §14.3 CommandPalette real typing (A-28)", () => {
  it("filters commands with real userEvent typing and runs the matched command on Enter", async () => {
    const onAction = vi.fn();
    render(
      <VultoProvider platform="other">
        <CommandPalette defaultOpen onAction={onAction}>
          <MenuItem id="new-task">Create task</MenuItem>
          <MenuItem id="open-billing">Open billing</MenuItem>
          <MenuItem id="export-csv">Export timesheets</MenuItem>
        </CommandPalette>
      </VultoProvider>,
    );

    const dialog = await screen.findByRole("dialog");
    const searchbox = within(dialog).getByRole("searchbox");
    await waitFor(() => expect(searchbox).toHaveFocus());

    await userEvent.type(searchbox, "billing");
    await waitFor(() => {
      const items = within(dialog).getAllByRole("menuitem");
      expect(items).toHaveLength(1);
      expect(items[0]).toHaveTextContent("Open billing");
    });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(onAction).toHaveBeenCalledWith("open-billing"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
