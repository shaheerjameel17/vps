import type { Meta, StoryObj } from "@storybook/react-vite";
import { MobileBar, Users } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { RealisticAppShell } from "./AppShell";
import { DocsMobileBar, mobileBarItems, MobileBarPage, PhoneFrame } from "./MobileBar";

const meta = {
  title: "Components/Mobile bar",
  component: MobileBar,
  args: { "aria-label": "Main", items: mobileBarItems },
  argTypes: { items: { control: false } },
  parameters: { layout: "padded" },
} satisfies Meta<typeof MobileBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <MobileBarPage />,
};

export const Playground: Story = {};

const onAction = fn();

/** Links and a button in one landmark, with the count in the name. */
export const Names: Story = {
  args: {
    items: [
      ...mobileBarItems.slice(0, 3),
      { id: "needs", label: "Needs", icon: Users, count: 120, onAction },
    ],
  },
  play: async ({ canvas }) => {
    const bar = within(canvas.getByRole("navigation", { name: "Main" }));
    await expect(bar.getByRole("link", { name: "Inbox 3" })).toBeInTheDocument();
    await expect(bar.getByRole("link", { name: "My Work" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(bar.getByRole("link", { name: "Time" })).not.toHaveAttribute(
      "aria-current",
    );
    await userEvent.click(bar.getByRole("button", { name: "Needs 99+" }));
    await expect(onAction).toHaveBeenCalledOnce();
  },
};

/** In a shell of a phone's width: More opens the sidebar, and Escape comes back to it. */
export const InAppShell: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: the shell shows the bar by its own width." },
  render: () => (
    <PhoneFrame>
      <RealisticAppShell mobileBar={<DocsMobileBar />} />
    </PhoneFrame>
  ),
  play: async ({ canvas, canvasElement }) => {
    const bar = await canvas.findByRole("navigation", { name: "Main" });
    const more = within(bar).getByRole("button", { name: "More" });
    await expect(more).toHaveAttribute("aria-expanded", "false");
    more.focus();
    await userEvent.keyboard("{Enter}");
    const drawer = await within(canvasElement.ownerDocument.body).findByRole("dialog", {
      name: "Navigation",
    });
    await expect(drawer).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(more).toHaveAttribute("aria-expanded", "false"));
    await waitFor(() => expect(more).toHaveFocus());

    // The content ends where the bar starts.
    const main = canvas.getByRole("main").getBoundingClientRect();
    await expect(main.bottom).toBeLessThanOrEqual(bar.getBoundingClientRect().top);
  },
};
