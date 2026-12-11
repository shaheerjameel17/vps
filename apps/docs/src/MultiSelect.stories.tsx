import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, Dialog, MultiSelect } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { personItems, projectItems } from "./Combobox";
import { FieldFrame } from "./component-page";
import { MultiSelectPage, MultiSelectStateMatrix } from "./MultiSelect";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const openDecorator: Decorator = (Story) => (
  <div style={{ minBlockSize: "var(--size-overlay-dialog-sm)" }}>
    <FieldFrame>
      <Story />
    </FieldFrame>
  </div>
);

const meta = {
  title: "Components/Multi-select",
  component: MultiSelect,
  args: {
    label: "Assignees",
    description: "Pick one or more people.",
    errorMessage: "Select at least one person.",
    placeholder: "Add assignees…",
    items: personItems,
    onSelectionChange: fn(),
    onInputChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isInvalid: { control: "boolean" },
    isPending: { control: "boolean" },
  },
} satisfies Meta<typeof MultiSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <MultiSelectPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <MultiSelectStateMatrix />,
};

export const Open: Story = {
  args: {
    defaultOpen: true,
    defaultSelectedKeys: new Set(["ananya", "tariq"]),
  },
  decorators: [openDecorator],
};

export const Loading: Story = {
  args: { defaultOpen: true, items: [], isPending: true, loadingLabel: "assignees" },
  decorators: [openDecorator],
};

export const Empty: Story = {
  args: { defaultOpen: true, items: [], defaultInputValue: "zzz" },
  decorators: [openDecorator],
};

export const ManyChips: Story = {
  parameters: { layout: "padded" },
  args: {
    label: "Projects",
    items: projectItems,
    defaultSelectedKeys: new Set(["atlas", "beacon", "cobalt", "delta"]),
  },
  decorators: [framed],
};

export const NarrowOverflow: Story = {
  parameters: { layout: "padded" },
  args: {
    label: "Projects",
    items: projectItems,
    defaultSelectedKeys: new Set(["atlas", "beacon", "cobalt", "delta"]),
    maxVisibleChips: 2,
  },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "var(--size-column-board)", inlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
};

/** Typing filters, announces results politely, Enter selects, Backspace and chip button remove. */
export const KeyboardAndAnnouncement: Story = {
  args: {
    defaultSelectedKeys: new Set(["tariq"]),
  },
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("combobox", { name: /Assignees/ });
    input.focus();
    await expect(input).toHaveFocus();

    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();

    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    input.focus();
    const option = await within(document.body).findByRole("option", {
      name: /Ananya Rao/,
    });
    await userEvent.click(option);
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalled());
    const lastCall = (args.onSelectionChange as ReturnType<typeof fn>).mock.calls.at(
      -1,
    )?.[0];
    expect(lastCall).toBeInstanceOf(Set);
    expect([...lastCall]).toEqual(expect.arrayContaining(["tariq", "ananya"]));

    // Clear input then Backspace on empty input removes last chip (Tariq, since items order is [ananya, tariq]).
    await userEvent.clear(input);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Tariq Mansoor" })).toBeNull();
    });

    // Close popover, then remove remaining chip via its accessible remove button.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    const removeAnanya = view.getByRole("button", { name: "Remove Ananya Rao" });
    await userEvent.click(removeAnanya);
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Remove Ananya Rao" })).toBeNull();
    });
  },
};

export const InsideDialog: Story = {
  parameters: { layout: "padded" },
  render: function DialogStory(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Edit assignees</Button>
        <Dialog isOpen={open} onOpenChange={setOpen} title="Edit assignees">
          <MultiSelect
            label="Assignees"
            placeholder="Add assignees…"
            items={personItems}
            onSelectionChange={args.onSelectionChange}
          />
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await userEvent.click(view.getByRole("button", { name: "Edit assignees" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Edit assignees",
    });

    const input = within(dialog).getByRole("combobox", { name: /Assignees/ });
    input.focus();
    await expect(input).toHaveFocus();
    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();
    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalled());
    await expect(within(document.body).getByRole("listbox")).toBeInTheDocument();

    // Clear filter text, then first Escape closes the popover, leaving the dialog open.
    await userEvent.clear(input);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());
    await expect(
      within(dialog).getByRole("button", { name: "Remove Ananya Rao" }),
    ).toBeInTheDocument();
    await expect(
      within(document.body).getByRole("dialog", { name: "Edit assignees" }),
    ).toBeInTheDocument();

    // Second Escape closes the dialog.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        within(document.body).queryByRole("dialog", { name: "Edit assignees" }),
      ).toBeNull(),
    );
  },
};
