import type { Meta, StoryObj } from "@storybook/react-vite";
import { Breadcrumb } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { BreadcrumbPage, longBreadcrumbItems, sampleBreadcrumbItems } from "./Breadcrumb";

const meta = {
  title: "Components/Breadcrumb",
  component: Breadcrumb,
  args: {
    items: sampleBreadcrumbItems,
    label: "Breadcrumb",
  },
  argTypes: {
    items: { control: "object" },
    label: { control: "text" },
  },
} satisfies Meta<typeof Breadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <BreadcrumbPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const Truncated: Story = {
  parameters: { layout: "padded" },
  args: { items: longBreadcrumbItems },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "var(--size-overlay-dialog-sm)" }}>
        <Story />
      </div>
    ),
  ],
};

export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  args: {
    items: [
      { id: "clients", label: "Clients", onAction: fn() },
      { id: "audit", label: "Q4 Platform Audit" },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    await expect(
      view.getByRole("navigation", { name: "Breadcrumb" }),
    ).toBeInTheDocument();
    const current = view.getByText("Q4 Platform Audit").closest(".vps-breadcrumb__link");
    await expect(current).toHaveAttribute("aria-current", "page");

    await userEvent.tab();
    const first = view.getByRole("link", { name: "Clients" });
    await expect(first).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.items[0]?.onAction).toHaveBeenCalled();
  },
};
