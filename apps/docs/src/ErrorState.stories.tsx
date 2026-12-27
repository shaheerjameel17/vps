import type { Meta, StoryObj } from "@storybook/react-vite";
import { ErrorState } from "@vps/ui";
import { stateSizes } from "@vps/ui/internal";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { ErrorStatePage, RaisedError } from "./ErrorState";
import { type Finish, Frame, RetryingList } from "./states-examples";

const meta = {
  title: "Components/Error state",
  component: ErrorState,
  args: {
    title: "Tasks did not load",
    description: "Check your connection and try again.",
    details: "GET /tasks: 503 Service Unavailable",
    size: "page",
    raisedBy: "page",
    isPending: false,
    onRetry: () => {},
  },
  argTypes: {
    title: { control: "text" },
    description: { control: "text" },
    details: { control: "text" },
    size: { control: "inline-radio", options: stateSizes },
    raisedBy: { control: "inline-radio", options: ["page", "system", "action"] },
    isPending: { control: "boolean" },
    onRetry: { control: false },
    focusAfterRetryRef: { control: false },
    icon: { control: false },
    headingLevel: { control: "inline-radio", options: [1, 2, 3, 4] },
  },
} satisfies Meta<typeof ErrorState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <ErrorStatePage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** The state is all the page shows, so its title is the page's level 1 heading. */
export const WholePage: Story = {
  parameters: { layout: "padded" },
  args: { headingLevel: 1 },
  play: async ({ canvasElement }) => {
    const headings = within(canvasElement).getAllByRole("heading");
    await expect(headings).toHaveLength(1);
    await expect(headings[0]).toHaveAccessibleName("Error: Tasks did not load");
    await expect(headings[0]?.tagName).toBe("H1");
  },
};

/** What came with the page has no live role. The details open and close by keyboard. */
export const Details: Story = {
  parameters: { layout: "padded" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Error:")).toBeInTheDocument();
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(canvas.queryByRole("status")).toBeNull();
    const code = canvas.getByText("GET /tasks: 503 Service Unavailable");
    await expect(code).not.toBeVisible();

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Retry" })).toHaveFocus();
    await userEvent.tab();
    const toggle = canvas.getByRole("button", { name: "Technical details" });
    await expect(toggle).toHaveFocus();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{Enter}");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(code).toBeVisible());
    await userEvent.keyboard(" ");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  },
};

/** An error that answers an action interrupts, without taking focus. */
export const RaisedByAction: Story = {
  parameters: { layout: "padded" },
  render: () => <RaisedError />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const open = canvas.getByRole("button", { name: "Open report" });
    open.focus();
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "Error: The report did not open",
    );
    await expect(open).toHaveFocus();
  },
};

const held: { finish?: Finish } = {};
const hold = (finish: Finish) => {
  held.finish = finish;
};
/** Forgets the last story's retry, so that a play cannot end one it did not start. */
const forget = () => {
  delete held.finish;
};
const retrying = () => (
  <Frame>
    <RetryingList settle={hold} />
  </Frame>
);

/** A retry that fails: focus is still on Retry, and the error is now an alert, each time. */
export const RetryFails: Story = {
  parameters: { layout: "padded" },
  render: retrying,
  play: async ({ canvasElement }) => {
    forget();
    const canvas = within(canvasElement);
    const retry = canvas.getByRole("button", { name: "Retry" });
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(retry).toHaveAttribute("data-pending"));
    await expect(retry).toHaveFocus();
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(held.finish).toBeDefined();

    held.finish?.(false);
    const first = await canvas.findByRole("alert");
    await expect(first).toHaveTextContent("Error: Tasks did not load");
    await expect(retry).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    held.finish?.(false);
    // A new element, so the same words are announced again.
    await waitFor(() => expect(canvas.getByRole("alert")).not.toBe(first));
    await expect(retry).toHaveFocus();
  },
};

/** A retry that works: focus moves to the content that replaced the error. */
export const RetrySucceeds: Story = {
  parameters: { layout: "padded" },
  render: retrying,
  play: async ({ canvasElement }) => {
    forget();
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(held.finish).toBeDefined();
    held.finish?.(true);
    const content = await canvas.findByRole("group", { name: "Loaded tasks" });
    await waitFor(() => expect(content).toHaveFocus());
    await expect(canvas.queryByRole("button", { name: "Retry" })).toBeNull();
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};
