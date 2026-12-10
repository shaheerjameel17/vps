// What a modal does to the overlays around it (Linear PLT-81; PLT-54 batch 7).
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, CommandPalette, MenuItem, MenuSection, Tooltip } from "@vps/ui";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

const meta = {
  title: "Components/Overlay stacking",
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const body = () => within(document.body);

/** A page with a tooltip on a control, and a modal that opens from somewhere else. */
function PageWithModal() {
  const [isOpen, setOpen] = useState(false);
  // A page-wide shortcut, which opens the modal wherever the pointer and focus are.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "m") setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div>
      <Tooltip label="Create task">
        <Button>New task</Button>
      </Tooltip>
      <CommandPalette isOpen={isOpen} onOpenChange={setOpen}>
        <MenuSection title="Create">
          <MenuItem id="task">New task</MenuItem>
        </MenuSection>
      </CommandPalette>
    </div>
  );
}

/**
 * The pointer rests on a control, so its tooltip is open, and a modal opens by the
 * keyboard. The tooltip belongs to the page behind the modal and goes (PLT-54 batch 7).
 */
export const TooltipClosesForModal: Story = {
  render: () => <PageWithModal />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "New task" });
    // A person's pointer, so that React Aria sees hover.
    await userEvent.pointer({ target: document.body });
    await userEvent.hover(trigger);
    await waitFor(() => expect(body().getByRole("tooltip")).toBeInTheDocument(), {
      timeout: 3000,
    });
    // The pointer stays where it is, and the modal opens from the keyboard.
    await userEvent.keyboard("m");
    await body().findByRole("dialog");
    // Not a role query: React Aria hides everything outside a modal from assistive
    // technology, so a bubble that is still drawn would not be found by its role.
    await waitFor(() => expect(document.querySelector(".vps-tooltip")).toBeNull(), {
      timeout: 3000,
    });
  },
};

/** A modal covers the whole window, whatever is on the page behind it. Needs layout. */
export const ModalCoversThePage: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "jsdom has no layout, so elementFromPoint finds nothing." },
  render: () => <PageWithModal />,
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole("button", { name: "New task" });
    await userEvent.keyboard("m");
    const dialog = await body().findByRole("dialog");
    const scrim = dialog.closest("[data-rac]")?.parentElement;
    await waitFor(() => {
      const corners = [
        [1, 1],
        [window.innerWidth - 2, window.innerHeight - 2],
      ] as const;
      for (const [x, y] of corners) {
        expect(scrim?.contains(document.elementFromPoint(x, y))).toBe(true);
      }
    });
  },
};
