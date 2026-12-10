import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banner, calloutTones } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { BannerPage, DismissableBanner } from "./Banner";

const meta = {
  title: "Components/Banner",
  component: Banner,
  args: {
    tone: "warning",
    children: "Two projects are over budget this month.",
    raisedBy: "page",
  },
  argTypes: {
    tone: { control: "inline-radio", options: calloutTones },
    children: { control: "text", name: "message" },
    raisedBy: { control: "inline-radio", options: ["page", "system", "action"] },
    action: { control: "object" },
    isDismissable: { control: "boolean" },
    onDismiss: { control: false },
    platform: { control: false },
  },
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <BannerPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

const onAction = fn();

export const ActionAndDismiss: Story = {
  parameters: { layout: "padded" },
  render: () => <DismissableBanner onAction={onAction} />,
  play: async ({ canvasElement }) => {
    onAction.mockClear();
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Review" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onAction).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Dismiss" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByText(/close on Friday/)).toBeNull();
  },
};

export const DangerStays: Story = {
  parameters: { layout: "padded" },
  render: () => <DismissableBanner tone="danger" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Error:")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Dismiss" })).toBeNull();
  },
};

export const DangerAllowedToGo: Story = {
  parameters: { layout: "padded" },
  render: () => <DismissableBanner tone="danger" isDismissable />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }));
    await expect(canvas.queryByText(/accounting sync/)).toBeNull();
  },
};
