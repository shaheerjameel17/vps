// What a modal does to the overlays around it (Linear PLT-81; PLT-54 batch 7).
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  color,
  CommandPalette,
  Dialog,
  MenuItem,
  MenuSection,
  PopoverTrigger,
  Tooltip,
  z,
} from "@vps/ui";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { EditTaskDialog } from "./Dialog";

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
      <PopoverTrigger label="About tasks" trigger={<Button>Help</Button>}>
        Tasks belong to a project.
      </PopoverTrigger>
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

/** A popover left open on the page goes too: its layer is above the modal's. */
export const PopoverClosesForModal: Story = {
  render: () => <PageWithModal />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Help" }));
    await body().findByRole("dialog", { name: "About tasks" });
    await userEvent.keyboard("m");
    await waitFor(
      () => expect(document.querySelector(".vps-popover__dialog")).toBeNull(),
      { timeout: 3000 },
    );
  },
};

/** The element is what the pointer would hit at its own centre: nothing is drawn over it. */
async function expectOnTop(selector: string) {
  await waitFor(() => {
    const element = document.querySelector(selector) as HTMLElement;
    expect(element).not.toBeNull();
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    expect(element.contains(hit)).toBe(true);
  });
}

const closed = (selector: string) =>
  waitFor(() => expect(document.querySelector(selector)).toBeNull(), {
    timeout: 5000,
  });

const needsStacking = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    ciSkipJsdom: "Needs layout and stacking: jsdom has no elementFromPoint.",
  },
};

/**
 * A tooltip, a menu, a select and a popover opened from inside a dialog are each drawn
 * above it (PLT-81).
 */
export const AboveDialog: Story = {
  ...needsStacking,
  render: () => <EditTaskDialog />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Edit task" }),
    );
    const dialog = await body().findByRole("dialog", { name: "Edit task" });
    const view = within(dialog);

    const filter = view.getByRole("button", { name: "Filter" });
    await waitFor(() =>
      expect(view.getByRole("textbox", { name: "Title" })).toHaveFocus(),
    );
    for (let step = 0; step < 12 && document.activeElement !== filter; step++) {
      await userEvent.tab();
    }
    await expectOnTop(".vps-tooltip");
    await userEvent.keyboard("{Escape}");
    await closed(".vps-tooltip");

    await userEvent.click(view.getByRole("button", { name: "More actions" }));
    await expectOnTop("[role=menu]");
    await userEvent.keyboard("{Escape}");
    await closed("[role=menu]");

    await userEvent.click(view.getByRole("button", { name: /Owner/ }));
    await expectOnTop("[role=listbox]");
    await userEvent.keyboard("{Escape}");
    await closed("[role=listbox]");

    await userEvent.click(view.getByRole("button", { name: "About" }));
    await expectOnTop(".vps-popover__dialog");
  },
};

/** The same for the dialog's scrim: it covers the page's own sticky content too. */
export const DialogCoversThePage: Story = {
  ...needsStacking,
  render: () => (
    <div>
      <div
        data-testid="sticky"
        style={{
          position: "sticky",
          insetBlockStart: 0,
          zIndex: z["sticky-corner"],
          background: color.bg.subtle,
        }}
      >
        A sticky band on the page
      </div>
      <Dialog title="Over everything" trigger={<Button>Open dialog</Button>}>
        The scrim covers the band.
      </Dialog>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await userEvent.click(page.getByRole("button", { name: "Open dialog" }));
    await body().findByRole("dialog");
    const band = page.getByTestId("sticky").getBoundingClientRect();
    await waitFor(() => {
      const hit = document.elementFromPoint(band.x + 1, band.y + 1);
      expect(hit?.closest(".vps-dialog__overlay")).not.toBeNull();
    });
  },
};

/** The command palette covers the whole window, whatever is on the page behind it. Needs layout. */
export const PaletteCoversThePage: Story = {
  ...needsStacking,
  render: () => <PageWithModal />,
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole("button", { name: "New task" });
    await userEvent.keyboard("m");
    const dialog = await body().findByRole("dialog");
    const scrim = dialog.closest(".vps-palette__overlay");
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
