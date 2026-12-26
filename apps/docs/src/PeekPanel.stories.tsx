import type { Meta, StoryObj } from "@storybook/react-vite";
import { PeekPanel, size } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  Area,
  crumbsFor,
  PeekActions,
  PeekOverLongList,
  PeekPanelPage,
  TaskPeek,
} from "./PeekPanel";

const meta = {
  title: "Components/Peek panel",
  component: PeekPanel,
  args: {
    breadcrumb: crumbsFor("Reconcile Q3 timesheets"),
    isPreviousDisabled: false,
    isNextDisabled: false,
    children: "Match the signed timesheets against the statement of work.",
  },
  argTypes: {
    breadcrumb: { control: "object" },
    isPreviousDisabled: { control: "boolean" },
    isNextDisabled: { control: "boolean" },
    position: { control: false },
    "aria-label": { control: "text" },
    breadcrumbLabel: { control: "text" },
    isOpen: { control: false },
    onOpenChange: { control: false },
    onPrevious: { control: false },
    onNext: { control: false },
    actions: { control: false },
    returnFocus: { control: false },
    children: { control: "text" },
  },
} satisfies Meta<typeof PeekPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PeekPanelPage />,
};

/** Change the breadcrumb, the body and the disabled ends. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <Area height={size.panel.peek}>
      <PeekPanel
        {...args}
        defaultOpen
        onPrevious={() => {}}
        onNext={() => {}}
        actions={<PeekActions />}
      />
    </Area>
  ),
};

const onAction = fn();

/** A list of tasks with the peek of the current one: breadcrumb, previous and next, actions. */
export const TaskPeekStory: Story = {
  name: "Task peek",
  parameters: { layout: "fullscreen" },
  render: () => <TaskPeek onAction={onAction} />,
  play: async ({ canvasElement }) => {
    onAction.mockClear();
    const view = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const name = "Reconcile Q3 timesheets";
    const peek = await view.findByRole("dialog", { name });
    await expect(peek).toHaveAttribute("aria-modal", "false");

    const crumbs = within(peek).getByRole("navigation", { name: "Peek breadcrumb" });
    // The breadcrumb's collection draws its items a pass after the panel.
    await expect(
      await within(crumbs).findByRole("link", { name: "Harbour audit" }),
    ).toHaveAttribute("href", "#harbour");
    await expect(within(crumbs).getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "location",
    );
    await expect(within(peek).getByRole("button", { name: "Previous" })).toBeDisabled();

    // The actions menu keeps Escape to itself: it closes the menu, not the peek.
    const more = within(peek).getByRole("button", { name: "More actions" });
    await userEvent.click(more);
    const menu = await page.findByRole("menu");
    await waitFor(() => expect(menu).toBeVisible(), { timeout: 4000 });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("menu")).toBeNull(), { timeout: 4000 });
    await expect(view.getByRole("dialog", { name })).toBeVisible();
  },
};

/** Docked to the window: the list scrolls with the page and the peek stays (PLT-153). */
export const OverALongList: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PeekOverLongList />,
  play: async ({ canvasElement }) => {
    const peek = await within(canvasElement).findByRole("dialog");
    await expect(peek).toHaveAttribute("data-position", "viewport");
  },
};

/**
 * Escape closes and gives focus back; Enter on a row opens and moves focus in; J and K step,
 * and previous and next are disabled at the ends.
 */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <TaskPeek />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const focused = () => canvasElement.ownerDocument.activeElement as HTMLElement;
    const rows = () => [
      ...canvasElement.querySelectorAll<HTMLElement>('.vps-list-row[role="row"]'),
    ];
    await view.findByRole("dialog", { name: "Reconcile Q3 timesheets" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(rows()[0]).toHaveFocus());

    await userEvent.keyboard("{Enter}");
    const peek = await view.findByRole("dialog", { name: "Reconcile Q3 timesheets" });
    await waitFor(() => expect(peek).toHaveFocus());

    await userEvent.keyboard("j");
    await view.findByRole("dialog", { name: "Draft the scope change" });
    await userEvent.keyboard("k");
    await view.findByRole("dialog", { name: "Reconcile Q3 timesheets" });
    // At the first item K does nothing.
    await userEvent.keyboard("k");
    await waitFor(
      () =>
        expect(
          view.getByRole("dialog", { name: "Reconcile Q3 timesheets" }),
        ).toBeVisible(),
      { timeout: 4000 },
    );

    // The next button reaches the last item, is disabled there and keeps focus in the panel.
    const next = view.getByRole("button", { name: "Next" });
    next.focus();
    await userEvent.keyboard("{Enter}{Enter}{Enter}");
    await view.findByRole("dialog", { name: "Send the client summary" });
    await expect(next).toBeDisabled();
    await expect(view.getByRole("button", { name: "Previous" })).toBeEnabled();
    await waitFor(() => expect(peek.contains(focused())).toBe(true));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(rows()[3]).toHaveFocus());

    // The close button does the same as Escape.
    await userEvent.keyboard("{Enter}");
    const reopened = await view.findByRole("dialog");
    await userEvent.click(within(reopened).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(rows()[3]).toHaveFocus());
  },
};
