import type { Meta, StoryObj } from "@storybook/react-vite";
import { Radio, RadioGroup } from "@vps/ui";
import { expect, fn, userEvent, within } from "storybook/test";
import { RadioPage, RadioStateMatrix } from "./Radio";

const meta = {
  title: "Components/Radio",
  component: RadioGroup,
  args: {
    label: "View",
    description: "How the list is laid out.",
    errorMessage: "Choose a view.",
    defaultSelectedKey: "list",
    onSelectionChange: fn(),
    children: (
      <>
        <Radio value="list" description="Rows, grouped by status.">
          List
        </Radio>
        <Radio value="board">Board</Radio>
        <Radio value="timeline" isDisabled>
          Timeline
        </Radio>
      </>
    ),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    orientation: { control: "inline-radio", options: ["vertical", "horizontal"] },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <RadioPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <RadioStateMatrix />,
};

/** The group is one tab stop; arrow keys move and select, and skip the disabled radio. */
export const KeyboardWalkthrough: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole("radio", { name: "List" });
    const board = canvas.getByRole("radio", { name: "Board" });
    await userEvent.tab();
    await expect(list).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(board).toHaveFocus();
    await expect(board).toBeChecked();
    await userEvent.keyboard("{ArrowDown}");
    await expect(list).toBeChecked();
    await expect(args.onSelectionChange).toHaveBeenCalledTimes(2);
  },
};
