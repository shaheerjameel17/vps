import type { Meta, StoryObj } from "@storybook/react-vite";
import { MenuTrigger, SubmenuItem } from "@vps/ui";
import { submenuOpenDelay } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { assignItems } from "./Menu";
import { SubmenuPage, submenuParent, submenuTrigger } from "./Submenu";
import { Users } from "@vps/ui";

const meta = {
  title: "Components/Submenu",
  component: SubmenuItem,
  args: {
    id: "assign",
    icon: Users,
    children: "Assign to",
    menu: assignItems(),
    onAction: fn(),
  },
  argTypes: {
    menu: { control: false },
    children: { control: "text" },
    delay: { control: "number" },
    selectionMode: { control: "inline-radio", options: ["none", "single", "multiple"] },
  },
} satisfies Meta<typeof SubmenuItem>;

export default meta;
type Story = StoryObj<typeof meta>;

const room = {
  decorators: [
    (Story: () => React.ReactElement) => (
      <div style={{ minBlockSize: "var(--size-overlay-dialog-md)" }}>
        <Story />
      </div>
    ),
  ],
};

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SubmenuPage />,
};

/** The item inside its menu, with the controls of the submenu. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  ...room,
  render: (args) => (
    <MenuTrigger trigger={submenuTrigger} aria-label="Task actions">
      {submenuParent()}
      <SubmenuItem {...args} id="assign-too" />
    </MenuTrigger>
  ),
};

/** Right opens the submenu and moves into it; the submenu stays open for the page to show. */
export const Open: Story = {
  ...room,
  render: () => (
    <MenuTrigger trigger={submenuTrigger} aria-label="Task actions">
      {submenuParent()}
    </MenuTrigger>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Task actions" }),
    );
    const menu = await within(document.body).findByRole("menu", { name: "Task actions" });
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
    const submenu = await within(document.body).findByRole("menu", { name: "Assign to" });
    await expect(
      within(submenu).getByRole("menuitem", { name: "Ada Lovelace" }),
    ).toHaveFocus();
    await expect(
      within(menu).getByRole("menuitem", { name: "Assign to" }),
    ).toHaveAttribute("aria-expanded", "true");
  },
};

/** Right opens, Left closes and returns focus to the item, Escape closes the menu. */
export const KeyboardWalkthrough: Story = {
  ...room,
  render: Open.render,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Task actions" });
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    const menu = await within(document.body).findByRole("menu", { name: "Task actions" });
    // Wait for the menu popover to finish positioning before hovering so a layout shift
    // under slow CPU cannot fire a stray pointerover outside the item and cancel hover intent.
    await waitFor(() => expect(menu.closest("[data-placement]")).not.toBeNull());
    const parent = within(menu).getByRole("menuitem", { name: "Assign to" });
    await expect(parent).toHaveAttribute("aria-haspopup", "menu");
    await expect(parent).toHaveAttribute("aria-expanded", "false");
    // Enter focuses the first item, so the fourth item is three arrows away.
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    await expect(parent).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const submenu = await within(document.body).findByRole("menu", { name: "Assign to" });
    await expect(within(submenu).getAllByRole("menuitem")).toHaveLength(3);
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      within(submenu).getByRole("menuitem", { name: "Grace Hopper" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("menu", { name: "Assign to" })).toBeNull(),
    );
    // React Aria puts focus back on the frame after the overlay is gone.
    await waitFor(() => expect(parent).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Resting the pointer on the item opens the submenu after the hover delay. */
export const HoverIntent: Story = {
  ...room,
  render: Open.render,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Task actions" }),
    );
    const menu = await within(document.body).findByRole("menu", { name: "Task actions" });
    // Wait for the menu popover to finish positioning before hovering so a layout shift
    // under slow CPU cannot fire a stray pointerover outside the item and cancel hover intent.
    await waitFor(() => expect(menu.closest("[data-placement]")).not.toBeNull());
    const parent = within(menu).getByRole("menuitem", { name: "Assign to" });
    await userEvent.hover(parent);
    await expect(
      within(document.body).queryByRole("menu", { name: "Assign to" }),
    ).toBeNull();
    const submenu = await within(document.body).findByRole(
      "menu",
      { name: "Assign to" },
      { timeout: submenuOpenDelay * 10 },
    );
    await expect(submenu).toBeInTheDocument();
  },
};
