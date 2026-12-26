import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Avatar,
  Calendar,
  Icon,
  PriorityIcon,
  PropertyList,
  PropertyRow,
  TaskStatusIcon,
} from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { ThemePair } from "./component-page";
import {
  PanelFrame,
  PropertyRowPage,
  PropertyRowStateMatrix,
  TaskSidePanel,
} from "./PropertyRow";

const meta = {
  title: "Components/Property row",
  component: PropertyRow,
  args: {
    label: "Assignee",
    value: "Ayesha Khan",
  },
  argTypes: {
    label: { control: "text" },
    value: { control: "text" },
    valueText: { control: "text" },
    leading: { control: false },
    children: { control: false },
    options: { control: false },
    menu: { control: false },
    selectedKey: { control: false },
    onSelectionChange: { control: false },
  },
} satisfies Meta<typeof PropertyRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PropertyRowPage />,
};

/** Change the label and the value. Clear the value for an empty row. */
export const Playground: Story = {
  parameters: { layout: "padded" },
  render: (args) => (
    <PanelFrame>
      <PropertyList aria-label="Playground">
        <PropertyRow
          {...args}
          value={args.value === "" ? undefined : args.value}
          leading={args.value ? <Avatar name={args.value} decorative /> : undefined}
        />
        <PropertyRow
          label="Status"
          value="In progress"
          leading={<TaskStatusIcon status="in_progress" decorative />}
          options={[{ id: "in_progress", label: "In progress" }]}
          selectedKey="in_progress"
        />
      </PropertyList>
    </PanelFrame>
  ),
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <PropertyRowStateMatrix />,
};

/** A value leads with a status glyph, a priority icon, an avatar or a calendar icon (§22.5). */
export const LeadingGlyphs: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <ThemePair>
      {(theme) => (
        <PanelFrame>
          <PropertyList aria-label={`Leading glyphs, ${theme}`}>
            <PropertyRow
              label="Status"
              value="In progress"
              leading={<TaskStatusIcon status="in_progress" decorative />}
            />
            <PropertyRow
              label="Priority"
              value="High"
              leading={<PriorityIcon priority="high" decorative />}
            />
            <PropertyRow
              label="Assignee"
              value="Ayesha Khan"
              leading={<Avatar name="Ayesha Khan" decorative />}
            />
            <PropertyRow
              label="Due date"
              value="11 Dec 2026"
              leading={<Icon icon={Calendar} size="sm" color="muted" />}
            />
          </PropertyList>
        </PanelFrame>
      )}
    </ThemePair>
  ),
  play: async ({ canvasElement }) => {
    const leads = canvasElement.querySelectorAll(".vps-property-row__leading");
    await expect(leads).toHaveLength(8);
    for (const lead of leads) await expect(lead).toHaveAttribute("aria-hidden", "true");
  },
};

const onChange = fn();

/** Status, priority, assignee, project, due date, labels and estimate: one empty, one read-only. */
export const TaskSidePanelStory: Story = {
  name: "Task side panel",
  parameters: { layout: "padded" },
  render: () => (
    <PanelFrame>
      <TaskSidePanel onChange={onChange} />
    </PanelFrame>
  ),
  play: async ({ canvasElement }) => {
    onChange.mockClear();
    const view = within(canvasElement);
    const list = view.getByRole("term", { name: "Status" }).closest("dl");
    await expect(list).not.toBeNull();
    await expect((list as HTMLElement).tagName).toBe("DL");
    // dt and dd pair up: seven of each.
    await expect((list as HTMLElement).querySelectorAll("dt")).toHaveLength(7);
    await expect((list as HTMLElement).querySelectorAll("dd")).toHaveLength(7);
    // The editable values are buttons named by label and value.
    for (const name of [
      "Status: In progress",
      "Priority: High",
      "Assignee: Ayesha Khan",
      "Due date: Due 11 Dec, soon",
      "Labels: Finance",
      "Estimate: None",
    ]) {
      await expect(view.getByRole("button", { name })).toBeVisible();
    }
    // The read-only row is plain content: no button, nothing focusable.
    const project = (list as HTMLElement).querySelectorAll("dd")[3] as HTMLElement;
    await expect(project).toHaveTextContent("Harbour audit extension");
    await expect(project.querySelectorAll("button, [tabindex]")).toHaveLength(0);
    // The empty value is a dash to the eye and None to a screen reader.
    const estimate = (list as HTMLElement).querySelectorAll("dd")[6] as HTMLElement;
    await expect(estimate).toHaveTextContent("—");
    await expect(estimate).toHaveTextContent("None");
  },
};

/** The editable value opens a menu; choosing changes the value and the name. */
export const EditingAValue: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <PanelFrame>
      <TaskSidePanel onChange={onChange} />
    </PanelFrame>
  ),
  play: async ({ canvasElement }) => {
    onChange.mockClear();
    const view = within(canvasElement);
    const button = view.getByRole("button", { name: "Assignee: Ayesha Khan" });
    await userEvent.click(button);
    // The menu is in a popover on the page, outside the canvas.
    const page = within(document.body);
    const menu = await page.findByRole("menu", { name: "Assignee: Ayesha Khan" });
    await waitFor(() => expect(menu).toBeVisible(), { timeout: 4000 });
    const current = within(menu).getByRole("menuitemradio", { name: "Ayesha Khan" });
    await expect(current).toHaveAttribute("aria-checked", "true");
    await userEvent.click(
      within(menu).getByRole("menuitemradio", { name: "Grace Hopper" }),
    );
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith("assignee", "Grace Hopper"),
    );
    await expect(
      await view.findByRole("button", { name: "Assignee: Grace Hopper" }),
    ).toBeVisible();
    await waitFor(() => expect(page.queryByRole("menu")).toBeNull(), { timeout: 4000 });
    // Focus returns to the value.
    await waitFor(() =>
      expect(view.getByRole("button", { name: "Assignee: Grace Hopper" })).toHaveFocus(),
    );
  },
};

/** Tab visits each editable value; Enter opens its menu and Escape closes it. */
export const KeyboardWalkthrough: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <PanelFrame>
      <TaskSidePanel />
    </PanelFrame>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const status = view.getByRole("button", { name: "Status: In progress" });
    status.focus();
    await waitFor(() => expect(status).toHaveFocus());
    await userEvent.tab();
    await waitFor(() =>
      expect(view.getByRole("button", { name: "Priority: High" })).toHaveFocus(),
    );
    await userEvent.tab();
    await userEvent.tab();
    // The read-only project row is skipped: the next stop after the assignee is the due date.
    await waitFor(() =>
      expect(
        view.getByRole("button", { name: "Due date: Due 11 Dec, soon" }),
      ).toHaveFocus(),
    );
    await userEvent.keyboard("{Enter}");
    const menu = await within(document.body).findByRole("menu");
    await waitFor(() => expect(menu).toBeVisible(), { timeout: 4000 });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull(), {
      timeout: 4000,
    });
    await waitFor(() =>
      expect(
        view.getByRole("button", { name: "Due date: Due 11 Dec, soon" }),
      ).toHaveFocus(),
    );
  },
};

/** A long value is cut with an ellipsis; the whole text stays in the title and the page. */
export const LongValue: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    layout: "padded",
    ciSkipJsdom:
      "Needs layout: jsdom reports every scroll and client width as 0, so truncation cannot be measured.",
  },
  render: () => (
    <PanelFrame>
      <PropertyList aria-label="Long value">
        <PropertyRow
          label="Project"
          value="Prepare the utilisation summary for the Monday leadership review, with the bench forecast"
        />
        <PropertyRow
          label="Assignee"
          value="Maximilian Alexander von Habsburg-Lothringen"
          options={[{ id: "a", label: "Maximilian Alexander von Habsburg-Lothringen" }]}
          selectedKey="a"
        />
      </PropertyList>
    </PanelFrame>
  ),
  play: async ({ canvasElement }) => {
    const texts = [
      ...canvasElement.querySelectorAll<HTMLElement>(".vps-property-row__text"),
    ];
    await expect(texts).toHaveLength(2);
    for (const text of texts) {
      await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
      await expect(getComputedStyle(text).textOverflow).toBe("ellipsis");
      await expect(text).toHaveAttribute("title", text.textContent ?? "");
    }
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Assignee: Maximilian Alexander von Habsburg-Lothringen",
      }),
    ).toBeVisible();
  },
};
