import type { Meta, StoryObj } from "@storybook/react-vite";
import { calloutTones, InlineAlert } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { InlineAlertPage, RaisedAlerts } from "./InlineAlert";

const meta = {
  title: "Components/Inline alert",
  component: InlineAlert,
  args: {
    tone: "warning",
    title: "Three days are unfilled",
    children: "Add people, or move the milestone.",
    raisedBy: "page",
  },
  argTypes: {
    tone: { control: "inline-radio", options: calloutTones },
    title: { control: "text" },
    children: { control: "text", name: "body" },
    raisedBy: { control: "inline-radio", options: ["page", "system", "action"] },
    action: { control: "object" },
    onDismiss: { control: false },
    platform: { control: false },
  },
} satisfies Meta<typeof InlineAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <InlineAlertPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** What came with the page has no role: it is read in its place, not announced. */
export const StaticContent: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Three days are unfilled")).toBeVisible();
    await expect(canvas.getByText("Warning:")).toBeInTheDocument();
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(canvas.queryByRole("status")).toBeNull();
  },
};

const onRetry = fn();

/** Only a warning or danger that answers an action interrupts. */
export const RaisedByAction: Story = {
  parameters: { layout: "padded" },
  render: () => <RaisedAlerts onRetry={onRetry} />,
  play: async ({ canvasElement }) => {
    onRetry.mockClear();
    const canvas = within(canvasElement);
    const save = canvas.getByRole("button", { name: "Save project" });
    save.focus();
    await userEvent.keyboard("{Enter}");
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("Error: The project could not be saved");
    // Announced without taking focus.
    await expect(save).toHaveFocus();

    await userEvent.tab();
    await expect(within(alert).getByRole("button", { name: "Try again" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onRetry).toHaveBeenCalledTimes(1);

    await userEvent.tab();
    await expect(within(alert).getByRole("button", { name: "Dismiss" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByRole("alert")).toBeNull();

    await userEvent.click(canvas.getByRole("button", { name: "Approve timesheet" }));
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "Success: Timesheet approved",
    );
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};
