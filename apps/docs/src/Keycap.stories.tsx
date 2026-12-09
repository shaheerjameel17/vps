import type { Meta, StoryObj } from "@storybook/react-vite";
import { Keycap } from "@vps/ui";
import { KeycapMatrix, KeycapPage } from "./Keycap";

const meta = {
  title: "Components/Keycap",
  component: Keycap,
  args: { keys: "G then P" },
  argTypes: {
    keys: { control: "text" },
    platform: { control: "inline-radio", options: [undefined, "mac", "other"] },
  },
} satisfies Meta<typeof Keycap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <KeycapPage />,
};

export const Playground: Story = { parameters: { layout: "centered" } };

/** Mod, chords and sequences on both platforms. */
export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <KeycapMatrix />,
};
