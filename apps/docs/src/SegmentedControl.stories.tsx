import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarRange, FolderKanban, ListTodo, SegmentedControl } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { SegmentedControlPage, SegmentedControlStateMatrix } from "./SegmentedControl";

const layoutItems = [
  { id: "list", label: "List", icon: ListTodo },
  { id: "board", label: "Board", icon: FolderKanban },
  { id: "timeline", label: "Timeline", icon: CalendarRange },
] as const;

const meta = {
  title: "Components/Segmented control",
  component: SegmentedControl,
  args: {
    "aria-label": "Layout",
    items: layoutItems,
    defaultSelectedKey: "list",
    size: "sm",
    onSelectionChange: fn(),
  },
  argTypes: {
    size: { control: "inline-radio", options: ["sm", "md"] },
    isDisabled: { control: "boolean" },
    items: { control: false },
    onSelectionChange: { control: false },
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <SegmentedControlPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <SegmentedControlStateMatrix />,
};

/** Arrow keys move and select; Home and End jump to the first and last segments. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const list = view.getByRole("radio", { name: "List" });
    const board = view.getByRole("radio", { name: "Board" });
    const timeline = view.getByRole("radio", { name: "Timeline" });

    await expect(list).toBeChecked();
    list.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(board).toBeChecked());
    await expect(args.onSelectionChange).toHaveBeenCalledWith("board");

    await userEvent.keyboard("{End}");
    await waitFor(() => expect(timeline).toBeChecked());
    await expect(args.onSelectionChange).toHaveBeenCalledWith("timeline");

    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(list).toBeChecked());
    await expect(args.onSelectionChange).toHaveBeenCalledWith("list");
  },
};
