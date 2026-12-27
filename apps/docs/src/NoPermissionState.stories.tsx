import type { Meta, StoryObj } from "@storybook/react-vite";
import { Lock, NoPermissionState, VultoProvider } from "@vps/ui";
import { stateSizes } from "@vps/ui/internal";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { NoPermissionStatePage } from "./NoPermissionState";
import {
  Frame,
  NoPermissionList,
  NoPermissionPage,
  NoPermissionPanel,
  NoPermissionPeople,
} from "./states-examples";

const meta = {
  title: "Components/No permission state",
  component: NoPermissionState,
  args: {
    icon: Lock,
    title: "You don't have access to this project",
    description: "Ask a workspace admin or the project owner to grant you access.",
    size: "page",
    action: { label: "Request access", onAction: () => {} },
  },
  argTypes: {
    icon: { control: false },
    title: { control: "text" },
    description: { control: "text" },
    size: { control: "inline-radio", options: stateSizes },
    action: { control: "object" },
    link: { control: "object" },
    headingLevel: { control: "inline-radio", options: [1, 2, 3, 4] },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof NoPermissionState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <NoPermissionStatePage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** The state is all the page shows, so its title is the page's level 1 heading. */
export const WholePage: Story = {
  parameters: { layout: "padded" },
  args: { headingLevel: 1 },
  play: async ({ canvasElement }) => {
    const headings = within(canvasElement).getAllByRole("heading");
    await expect(headings).toHaveLength(1);
    await expect(headings[0]).toHaveAccessibleName(
      "You don't have access to this project",
    );
    await expect(headings[0]?.tagName).toBe("H1");
  },
};

/** Default page-sized state explaining what is restricted and who to ask. */
export const Default: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <NoPermissionPage includeLink={false} />
    </Frame>
  ),
};

const onRequestAccess = fn();

/** Page state with a Request access action and secondary link, tested by keyboard. */
export const WithAction: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <NoPermissionPage onAction={onRequestAccess} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    onRequestAccess.mockClear();
    const canvas = within(canvasElement);
    const body = within(document.body);
    await expect(
      canvas.getByRole("heading", { name: "You don't have access to this project" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("alert")).toBeNull();
    await waitFor(() =>
      expect(body.getByRole("status").textContent).toContain(
        "You don't have access to this project",
      ),
    );
    await userEvent.tab();
    const action = canvas.getByRole("button", { name: "Request access" });
    await expect(action).toHaveFocus();
    await expect(action).toHaveAttribute("data-variant", "primary");
    await userEvent.keyboard("{Enter}");
    await expect(onRequestAccess).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "About project roles" })).toHaveFocus();
  },
};

const onPanelAction = fn();

/** Compact inline variant inside a panel. */
export const CompactInPanel: Story = {
  parameters: { layout: "padded" },
  render: () => <NoPermissionPanel onAction={onPanelAction} />,
  play: async ({ canvasElement }) => {
    onPanelAction.mockClear();
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Activity is restricted")).toBeVisible();
    const action = canvas.getByRole("button", { name: "Request access" });
    await expect(action).toHaveAttribute("data-variant", "secondary");
    for (let press = 0; press < 4 && document.activeElement !== action; press++) {
      await userEvent.tab();
    }
    await expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onPanelAction).toHaveBeenCalledTimes(1);
  },
};

const onListAction = fn();

/** Inside a List empty slot. */
export const InAList: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <NoPermissionList onAction={onListAction} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    onListAction.mockClear();
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Tasks are restricted")).toBeVisible();
    const action = canvas.getByRole("button", { name: "Request access" });
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onListAction).toHaveBeenCalledTimes(1);
  },
};

const onTableAction = fn();

/** Inside a Table empty slot. */
export const InATable: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <NoPermissionPeople onAction={onTableAction} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    onTableAction.mockClear();
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Capacity is restricted")).toBeVisible();
    const action = canvas.getByRole("button", { name: "Request access" });
    for (let press = 0; press < 6 && document.activeElement !== action; press++) {
      await userEvent.tab();
    }
    await expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onTableAction).toHaveBeenCalledTimes(1);
  },
};
