import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { PercentSlider } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { PercentSliderPage, PercentSliderStateMatrix } from "./PercentSlider";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Percent slider",
  component: PercentSlider,
  args: {
    label: "Allocation",
    description: "Percentage of daily capacity.",
    defaultValue: 50,
    onChange: fn(),
    onChangeEnd: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    defaultValue: { control: { type: "number", min: 0, max: 100 } },
    step: { control: { type: "number", min: 1, max: 25 } },
    isDisabled: { control: "boolean" },
    onChange: { control: false },
    onChangeEnd: { control: false },
  },
} satisfies Meta<typeof PercentSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PercentSliderPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <PercentSliderStateMatrix />,
};

/** Keyboard steps: ArrowRight (+1), PageUp (+10), PageDown (-10), End (100), Home (0). */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const slider = view.getByRole("slider", { name: "Allocation" });
    const output = canvasElement.querySelector("output");
    await expect(output).not.toBeNull();

    await userEvent.tab();
    await expect(slider).toHaveFocus();
    await expect(output).toHaveTextContent("50%");

    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveValue("51");
    await expect(output).toHaveTextContent("51%");
    await expect(args.onChange).toHaveBeenCalledWith(51);

    await userEvent.keyboard("{PageUp}");
    await expect(slider).toHaveValue("61");
    await expect(output).toHaveTextContent("61%");

    await userEvent.keyboard("{PageDown}");
    await expect(slider).toHaveValue("51");
    await expect(output).toHaveTextContent("51%");

    await userEvent.keyboard("{End}");
    await expect(slider).toHaveValue("100");
    await expect(output).toHaveTextContent("100%");

    await userEvent.keyboard("{Home}");
    await expect(slider).toHaveValue("0");
    await expect(output).toHaveTextContent("0%");
    await expect(args.onChangeEnd).toHaveBeenCalled();
  },
};
