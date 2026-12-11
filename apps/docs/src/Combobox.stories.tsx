import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Combobox } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  ComboboxPage,
  ComboboxStateMatrix,
  personItems,
  plainItems,
  projectItems,
} from "./Combobox";
import { FieldFrame } from "./component-page";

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
  title: "Components/Combobox",
  component: Combobox,
  args: {
    label: "Owner",
    description: "Search by name or email.",
    errorMessage: "Choose an owner.",
    placeholder: "Search people…",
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
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ComboboxPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <ComboboxStateMatrix />,
};

export const Open: Story = {
  args: { defaultOpen: true, defaultSelectedKey: "ananya" },
  decorators: [openDecorator],
};

export const Loading: Story = {
  args: { defaultOpen: true, items: [], isPending: true, loadingLabel: "people" },
  decorators: [openDecorator],
};

export const Empty: Story = {
  args: { defaultOpen: true, items: [], defaultInputValue: "zzz" },
  decorators: [openDecorator],
};

export const PersonAndProject: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: "var(--space-16)" }}>
      <FieldFrame>
        <Combobox
          label="Person"
          placeholder="Search people…"
          items={personItems}
          defaultSelectedKey="tariq"
        />
      </FieldFrame>
      <FieldFrame>
        <Combobox
          label="Project"
          placeholder="Search projects…"
          items={projectItems}
          defaultSelectedKey="atlas"
        />
      </FieldFrame>
      <FieldFrame>
        <Combobox label="Practice" placeholder="Search practices…" items={plainItems} />
      </FieldFrame>
    </div>
  ),
};

/** Typing filters, announces results politely, ArrowDown + Enter selects, second Escape clears. */
export const KeyboardAndAnnouncement: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("combobox", { name: /Owner/ });
    await userEvent.tab();
    await expect(input).toHaveFocus();

    await userEvent.type(input, "ananya");
    const list = await within(document.body).findByRole("listbox");
    await expect(list).toBeInTheDocument();
    await expect(input).toHaveFocus();

    await waitFor(() => {
      const region = document.querySelector(".vps-announcer");
      expect(region?.textContent).toContain("1 result available");
    });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith("ananya"));
    await waitFor(() => expect(within(document.body).queryByRole("listbox")).toBeNull());

    // Second Escape while closed clears the input and selection.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(args.onSelectionChange).toHaveBeenCalledWith(null));
    await expect(input).toHaveValue("");
  },
};
