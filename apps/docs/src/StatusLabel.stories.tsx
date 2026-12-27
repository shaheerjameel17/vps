import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatusLabel } from "@vps/ui";
import { statusLabelTones } from "@vps/ui/internal";
import { expect, within } from "storybook/test";
import {
  StatusLabelPage,
  StatusLabelSurfaceMatrix,
  StatusLabelTones,
} from "./StatusLabel";

const meta = {
  title: "Components/Status label",
  component: StatusLabel,
  args: { children: "Client review", tone: "attention" },
  argTypes: {
    children: { control: "text", name: "text" },
    tone: { control: "select", options: statusLabelTones },
  },
} satisfies Meta<typeof StatusLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <StatusLabelPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const SurfaceMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <StatusLabelSurfaceMatrix />,
};

/** All tones side by side in both themes: warning and danger differ in hue. */
export const TonesSideBySide: Story = {
  parameters: { layout: "padded" },
  render: () => <StatusLabelTones />,
};

/** The status is text, not a control: it has no role and takes no focus. */
export const StaticText: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Client review")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
