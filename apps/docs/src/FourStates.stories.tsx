import type { Meta, StoryObj } from "@storybook/react-vite";
import { space, VultoProvider } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  AllFourStatesShowcase,
  FourStatesPage,
  FourStatesSurface,
  type SettleRetry,
} from "./FourStates";
import type { RetryOutcome } from "./four-states-data";
import { SpecimenRow } from "./component-page";

const meta = {
  title: "Patterns/Four states",
  component: FourStatesSurface,
  args: {
    surface: "list",
    defaultState: "populated",
    canCreate: true,
    showControls: true,
  },
  argTypes: {
    surface: { control: "inline-radio", options: ["list", "board", "panel"] },
    defaultState: {
      control: "inline-radio",
      options: ["populated", "loading", "empty", "error", "no_permission"],
    },
    canCreate: { control: "boolean" },
    showControls: { control: "boolean" },
    narrow: { control: "boolean" },
    state: { control: false },
    onStateChange: { control: false },
    settleRetry: { control: false },
    onCreate: { control: false },
  },
  decorators: [
    (Story) => (
      <VultoProvider platform="other">
        <Story />
      </VultoProvider>
    ),
  ],
} satisfies Meta<typeof FourStatesSurface>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <FourStatesPage />,
};

/** Combined story with tabs to switch state per surface (List, Board, Panel). */
export const AllFourStates: Story = {
  name: "All four states",
  parameters: { layout: "padded" },
  render: () => <AllFourStatesShowcase />,
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const body = within(document.body);

    // Switch List surface from Populated -> Loading via keyboard on its tablist.
    const listTabs = view.getByRole("tablist", { name: "List state" });
    const listPopulatedTab = within(listTabs).getByRole("tab", { name: "Populated" });
    listPopulatedTab.focus();
    await waitFor(() => expect(listPopulatedTab).toHaveFocus());

    await userEvent.keyboard("{ArrowRight}");
    const listLoadingTab = within(listTabs).getByRole("tab", { name: "Loading" });
    await waitFor(() => expect(listLoadingTab).toHaveAttribute("aria-selected", "true"));
    await expect(await body.findByText("Loading tasks")).toBeInTheDocument();
    await expect(body.getAllByRole("status")).toHaveLength(1);

    // Switch List surface to Empty and verify primary create action appears.
    await userEvent.keyboard("{ArrowRight}");
    await expect(view.getByRole("button", { name: "New task" })).toBeVisible();

    // Switch List surface to Error (no alert role before user retry).
    await userEvent.keyboard("{ArrowRight}");
    const listErrorTab = within(listTabs).getByRole("tab", { name: "Error" });
    await waitFor(() => expect(listErrorTab).toHaveAttribute("aria-selected", "true"));
    await expect(view.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(view.queryByRole("alert")).toBeNull();

    // Switch List surface to No permission (no Retry button, static content).
    listErrorTab.focus();
    await waitFor(() => expect(listErrorTab).toHaveFocus());
    await userEvent.keyboard("{ArrowRight}");
    const listNoPermissionTab = within(listTabs).getByRole("tab", {
      name: "No permission",
    });
    await waitFor(() =>
      expect(listNoPermissionTab).toHaveAttribute("aria-selected", "true"),
    );
    await expect(
      await view.findByRole("heading", {
        name: "You don't have access to Vulto Studio tasks",
      }),
    ).toBeVisible();
    await expect(view.queryByRole("button", { name: "Retry" })).toBeNull();
  },
};

/** Populated baseline across List, Board and Panel surfaces. */
export const Populated: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <SpecimenRow label="List">
        <FourStatesSurface surface="list" state="populated" />
      </SpecimenRow>
      <SpecimenRow label="Board">
        <FourStatesSurface surface="board" state="populated" />
      </SpecimenRow>
      <SpecimenRow label="Panel">
        <FourStatesSurface surface="panel" state="populated" />
      </SpecimenRow>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(
      view.getByRole("group", { name: "Loaded Vulto Studio tasks" }),
    ).toBeVisible();
    await expect(
      view.getByRole("group", { name: "Loaded Vulto Studio board" }),
    ).toBeVisible();
    await expect(
      view.getByRole("group", { name: "Loaded Vulto Studio properties" }),
    ).toBeVisible();
    await expect(view.queryByRole("alert")).toBeNull();
  },
};

/**
 * Loading across List, Board and Panel: skeleton rows for list and board, spinner for panel,
 * and one persistent polite status announcer (no alert role).
 */
export const Loading: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <SpecimenRow label="List">
        <FourStatesSurface surface="list" state="loading" />
      </SpecimenRow>
      <SpecimenRow label="Board">
        <FourStatesSurface surface="board" state="loading" />
      </SpecimenRow>
      <SpecimenRow label="Panel">
        <FourStatesSurface surface="panel" state="loading" />
      </SpecimenRow>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const body = within(document.body);

    // Exactly one persistent polite live region on the page; no alert role.
    await expect(await body.findByText(/^Loading /)).toBeInTheDocument();
    await expect(body.getAllByRole("status")).toHaveLength(1);
    await expect(view.queryByRole("alert")).toBeNull();

    // All three surfaces mark their loading area aria-busy="true".
    await expect(canvasElement.querySelectorAll('[aria-busy="true"]')).toHaveLength(3);

    // Skeleton rows for List and Board (4 each = 8 total) are hidden from AT.
    const rows = canvasElement.querySelectorAll(".vps-skeleton-row");
    await expect(rows).toHaveLength(8);
    for (const row of rows) {
      await expect(row).toHaveAttribute("aria-hidden", "true");
    }

    // Panel uses the spinner, also hidden from AT.
    const spinner = canvasElement.querySelector(".vps-spinner");
    await expect(spinner).not.toBeNull();
    await expect(spinner).toHaveAttribute("aria-hidden", "true");
  },
};

const onCreateTask = fn();

/**
 * Empty state with create permission (primary action moves focus to populated content on
 * activation) and without create permission (no button, explains who can grant).
 */
export const Empty: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <SpecimenRow label="List — can create">
        <FourStatesSurface
          surface="list"
          defaultState="empty"
          canCreate
          onCreate={onCreateTask}
        />
      </SpecimenRow>
      <SpecimenRow label="Board — read-only (no create permission)">
        <FourStatesSurface surface="board" state="empty" canCreate={false} />
      </SpecimenRow>
      <SpecimenRow label="Panel — read-only (no create permission)">
        <FourStatesSurface surface="panel" state="empty" canCreate={false} />
      </SpecimenRow>
    </div>
  ),
  play: async ({ canvasElement }) => {
    onCreateTask.mockClear();
    const view = within(canvasElement);

    // Read-only surfaces omit the create button (hidden, not disabled).
    await expect(
      view.getByText("Ask a project manager to add tasks to this board."),
    ).toBeVisible();
    await expect(
      view.getByText("Ask a workspace admin to set project properties."),
    ).toBeVisible();
    await expect(view.queryByRole("button", { name: "Add property" })).toBeNull();

    // Keyboard activation of primary action on List transitions to Populated and keeps focus.
    const createButton = view.getByRole("button", { name: "New task" });
    await expect(createButton).toHaveAttribute("data-variant", "primary");
    createButton.focus();
    await waitFor(() => expect(createButton).toHaveFocus());
    await userEvent.keyboard("{Enter}");

    await expect(onCreateTask).toHaveBeenCalledWith("list");
    const populatedList = await view.findByRole("group", {
      name: "Loaded Vulto Studio tasks",
    });
    await waitFor(() => expect(populatedList).toHaveFocus());
    await expect(view.queryByRole("button", { name: "New task" })).toBeNull();
  },
};

const held: { finish?: (outcome: RetryOutcome) => void } = {};
const holdSettle: SettleRetry = (finish) => {
  held.finish = finish;
};
const clearHeld = () => {
  delete held.finish;
};

/**
 * Error state across List, Board and Panel: page-load errors have no alert role; a failed
 * retry announces once with role="alert" while keeping focus on Retry; a successful retry
 * moves focus to the populated surface; Technical details opens and closes by keyboard.
 */
export const Error: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <SpecimenRow label="List — retry fails once, then succeeds">
        <FourStatesSurface surface="list" defaultState="error" settleRetry={holdSettle} />
      </SpecimenRow>
      <SpecimenRow label="Panel — error with technical details">
        <FourStatesSurface surface="panel" state="error" />
      </SpecimenRow>
    </div>
  ),
  play: async ({ canvasElement }) => {
    clearHeld();
    const view = within(canvasElement);

    // Initial page-load errors carry no live role (ENG-006 §19.5).
    await expect(view.queryByRole("alert")).toBeNull();

    // Activate List Retry via keyboard.
    const retries = view.getAllByRole("button", { name: "Retry" });
    const listRetry = retries[0];
    await expect(listRetry).toBeDefined();
    listRetry?.focus();
    await waitFor(() => expect(listRetry).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(listRetry).toHaveAttribute("data-pending"));
    await expect(listRetry).toHaveFocus();
    await expect(view.queryByRole("alert")).toBeNull();

    // First retry fails: exactly one alert appears and focus remains on Retry.
    held.finish?.("fail");
    const alert = await view.findByRole("alert");
    await expect(alert).toHaveTextContent("Error: Tasks did not load");
    await expect(view.getAllByRole("alert")).toHaveLength(1);
    await expect(listRetry).toHaveFocus();

    // Second retry succeeds: ErrorState unmounts and focus moves to the populated List region.
    await userEvent.keyboard("{Enter}");
    held.finish?.("succeed");
    const loadedRegion = await view.findByRole("group", {
      name: "Loaded Vulto Studio tasks",
    });
    await waitFor(() => expect(loadedRegion).toHaveFocus());
    await expect(view.queryByRole("alert")).toBeNull();

    // Technical details disclosure on Panel ErrorState opens and closes by keyboard.
    const detailsToggle = view.getByRole("button", { name: "Technical details" });
    detailsToggle.focus();
    await waitFor(() => expect(detailsToggle).toHaveFocus());
    await expect(detailsToggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{Enter}");
    await expect(detailsToggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard(" ");
    await expect(detailsToggle).toHaveAttribute("aria-expanded", "false");
  },
};

export const NarrowWidth: Story = {
  name: "Narrow width",
  parameters: { layout: "padded" },
  render: () => (
    <AllFourStatesShowcase
      defaultListState="error"
      defaultBoardState="empty"
      defaultPanelState="populated"
      narrow
    />
  ),
};

export const RightToLeft: Story = {
  name: "Right to left",
  parameters: { layout: "padded" },
  render: () => (
    <AllFourStatesShowcase
      defaultListState="populated"
      defaultBoardState="populated"
      defaultPanelState="error"
      dir="rtl"
    />
  ),
};

/** No permission across List, Board and Panel: static content, no Retry button. */
export const NoPermission: Story = {
  name: "No permission",
  parameters: { layout: "padded" },
  render: () => (
    <div style={{ display: "grid", gap: space["16"] }}>
      <SpecimenRow label="List">
        <FourStatesSurface surface="list" state="no_permission" />
      </SpecimenRow>
      <SpecimenRow label="Board">
        <FourStatesSurface surface="board" state="no_permission" />
      </SpecimenRow>
      <SpecimenRow label="Panel">
        <FourStatesSurface surface="panel" state="no_permission" />
      </SpecimenRow>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(
      view.getByRole("heading", { name: "You don't have access to Vulto Studio tasks" }),
    ).toBeVisible();
    await expect(
      view.getByRole("heading", { name: "You don't have access to this board" }),
    ).toBeVisible();
    await expect(view.getByText("Properties are restricted")).toBeVisible();
    await expect(view.queryByRole("button", { name: "Retry" })).toBeNull();
    await expect(view.queryByRole("alert")).toBeNull();
  },
};
