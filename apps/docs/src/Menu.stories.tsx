import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Ellipsis,
  IconButton,
  MenuItem,
  MenuSection,
  MenuTrigger,
  VultoProvider,
} from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  MenuPage,
  MenuStateMatrix,
  MenuSurfaceSpecimen,
  taskItems,
  taskMenu,
  viewItems,
} from "./Menu";

const meta = {
  title: "Components/Menu",
  component: MenuTrigger,
  args: {
    trigger: taskMenu,
    "aria-label": "Task actions",
    children: taskItems(),
    onAction: fn(),
  },
  argTypes: {
    trigger: { control: false },
    children: { control: false },
    selectionMode: { control: "inline-radio", options: ["none", "single", "multiple"] },
    placement: {
      control: "select",
      options: ["bottom start", "bottom end", "top start", "top end", "end top"],
    },
    "aria-label": { control: "text" },
  },
} satisfies Meta<typeof MenuTrigger>;

export default meta;
type Story = StoryObj<typeof meta>;

const room = {
  decorators: [
    (Story: () => React.ReactElement) => (
      // The shortcuts read as on a PC, on every machine.
      <VultoProvider platform="other">
        <div style={{ minBlockSize: "var(--size-overlay-dialog-md)" }}>
          <Story />
        </div>
      </VultoProvider>
    ),
  ],
};

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <MenuPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  ...room,
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <MenuStateMatrix />,
};

/** The menu held open: sections, shortcuts, a submenu, a disabled item and a danger item. */
export const Open: Story = {
  args: { defaultOpen: true },
  ...room,
};

/** What the two menus of choices share: the Display button, open, and the view items. */
const choice = {
  defaultOpen: true,
  trigger: <Button iconEnd={Ellipsis}>Display</Button>,
  "aria-label": "Display",
  children: viewItems(),
};

/** A menu of choices with one chosen: a check ends the chosen row. */
export const SingleChoice: Story = {
  args: {
    ...choice,
    selectionMode: "single",
    defaultSelectedKey: "labels",
  },
  ...room,
};

/** Several choices, each with a check; choosing one keeps the menu open. */
export const MultipleChoice: Story = {
  args: {
    ...choice,
    selectionMode: "multiple",
    defaultSelectedKeys: new Set(["labels", "dates"]),
  },
  ...room,
  play: async ({ canvasElement }) => {
    void canvasElement;
    const items = await within(document.body).findAllByRole("menuitemcheckbox");
    await expect(items).toHaveLength(3);
    await expect(items[0]).toHaveAttribute("aria-checked", "true");
    await expect(items[1]).toHaveAttribute("aria-checked", "false");
    await userEvent.click(items[1] as HTMLElement);
    await waitFor(() => expect(items[1]).toHaveAttribute("aria-checked", "true"));
    await expect(within(document.body).getByRole("menu")).toBeInTheDocument();
  },
};

/** The menu in the page, so a screenshot or a reader can see every part at once. */
export const Surface: Story = {
  parameters: { layout: "padded" },
  render: () => <MenuSurfaceSpecimen />,
};

/** Enter opens the menu, arrows move, Enter chooses, Escape closes with focus kept. */
export const KeyboardWalkthrough: Story = {
  ...room,
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Task actions" });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const menu = await within(document.body).findByRole("menu", { name: "Task actions" });
    await expect(menu).toBeInTheDocument();
    const items = within(menu).getAllByRole("menuitem");
    await expect(items.length).toBeGreaterThan(3);
    // Home and End reach the first and last item; the disabled item is skipped.
    await userEvent.keyboard("{End}");
    // An item with a shortcut is named by its label and then its keys (WCAG 2.5.3).
    await expect(
      within(menu).getByRole("menuitem", { name: "Delete task Ctrl D" }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(within(menu).getByRole("menuitem", { name: "Assign to" })).toHaveFocus();
    await userEvent.keyboard("{Home}{Enter}");
    // The menu passes the chosen item's key, and nothing else.
    await waitFor(() => expect(args.onAction).toHaveBeenCalledWith("edit"));
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    // React Aria puts focus back on the frame after the overlay is gone.
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await within(document.body).findByRole("menu");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Type-ahead jumps to the item that starts with the typed text. */
export const TypeAhead: Story = {
  ...room,
  args: {
    children: (
      <MenuSection title="Move to">
        <MenuItem id="inbox">Inbox</MenuItem>
        <MenuItem id="projects">Projects</MenuItem>
        <MenuItem id="planner">Planner</MenuItem>
      </MenuSection>
    ),
    trigger: <IconButton icon={Ellipsis} label="Task actions" variant="ghost" />,
  },
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Task actions" });
    await userEvent.click(trigger);
    const menu = await within(document.body).findByRole("menu");
    await userEvent.keyboard("pla");
    await expect(within(menu).getByRole("menuitem", { name: "Planner" })).toHaveFocus();
  },
};
