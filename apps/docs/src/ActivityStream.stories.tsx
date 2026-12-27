import type { Meta, StoryObj } from "@storybook/react-vite";
import { ActivityStream, CommentComposer, PeekPanel, size } from "@vps/ui";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import {
  ActivityFrame,
  activityItems,
  ActivityStreamPage,
  mentionPeople,
  TaskActivity,
} from "./ActivityStream";
import { Area, crumbsFor } from "./PeekPanel";

const meta = {
  title: "Components/Activity stream",
  component: ActivityStream,
  args: { "aria-label": "Activity on DEL-214", items: activityItems },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <ActivityFrame>
        <Story />
      </ActivityFrame>
    ),
  ],
} satisfies Meta<typeof ActivityStream>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  decorators: [],
  render: () => <ActivityStreamPage />,
};

/** The filter shows the comments, the changes or both, by mouse and by keyboard. */
export const Filter: Story = {
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const count = () => view.getAllByRole("listitem").length;
    await expect(count()).toBe(5);
    await userEvent.click(view.getByRole("radio", { name: "Comments" }));
    await expect(count()).toBe(2);
    await userEvent.keyboard("{ArrowRight}");
    await expect(view.getByRole("radio", { name: "Changes" })).toBeChecked();
    await expect(count()).toBe(3);
  },
};

const onSubmit = fn();

/** A mention and a comment, with the keyboard only. */
export const Comment: Story = {
  render: () => <TaskActivity name="Activity on DEL-214" onSubmit={onSubmit} />,
  play: async ({ canvasElement }) => {
    onSubmit.mockClear();
    const view = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const field = view.getByRole("textbox", { name: "Add a comment" });
    await userEvent.click(field);
    await userEvent.keyboard("Thanks @na");
    const option = await page.findByRole("option", { name: /Nadia Hussain/ });
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-activedescendant", option.id);
    await userEvent.keyboard("{Enter}");
    await expect(field).toHaveValue("Thanks @Nadia Hussain ");
    await expect(page.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.keyboard("for this{Enter}Done.{Control>}{Enter}{/Control}");
    await expect(onSubmit).toHaveBeenCalledWith("Thanks @Nadia Hussain for this\nDone.", [
      "nadia",
    ]);
    await expect(field).toHaveValue("");
    await expect(field).toHaveFocus();
    const items = view.getAllByRole("listitem");
    await expect(items.at(-1)).toHaveTextContent("Thanks @Nadia Hussain for this");
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.querySelector(".vps-announcer"),
      ).toHaveTextContent("Ayesha Khan commented"),
    );
  },
};

/** The list of people, open under the field. */
export const Mentions: Story = {
  render: () => <CommentComposer people={mentionPeople} onSubmit={onSubmit} />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(within(canvasElement).getByRole("textbox"));
    await userEvent.keyboard("@");
    await expect(await page.findAllByRole("option")).toHaveLength(4);
  },
};

export const Empty: Story = { args: { items: [] } };

export const Loading: Story = { args: { items: [], isPending: true } };

/** The same stream and composer in the narrow column of a peek panel. */
export const InPeekPanel: Story = {
  decorators: [],
  render: () => (
    <Area height={size.overlay["dialog-lg"]}>
      <PeekPanel breadcrumb={crumbsFor("Reconcile Q3 timesheets")} defaultOpen>
        <TaskActivity name="Activity on DEL-214" />
      </PeekPanel>
    </Area>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const peek = await page.findByRole("dialog", { name: "Reconcile Q3 timesheets" });
    const field = within(peek).getByRole("textbox", { name: "Add a comment" });
    await userEvent.click(field);
    await userEvent.keyboard("@b");
    await page.findByRole("option", { name: /Bilal Tariq/ });
    // Escape closes the list first, and the panel stays.
    await userEvent.keyboard("{Escape}");
    await expect(page.queryByRole("listbox")).not.toBeInTheDocument();
    await expect(peek).toBeVisible();
    await expect(field).toHaveValue("@b");
  },
};

/** Long words and names wrap, and the box grows with the text up to a limit. */
export const Layout: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "Needs layout: jsdom has no widths or heights to measure." },
  render: () => (
    <div data-testid="narrow" style={{ inlineSize: size.panel.properties }}>
      <TaskActivity
        name="Long activity"
        initialItems={[
          {
            id: "long",
            kind: "comment",
            actor: { name: "Maximiliana Featherstonehaugh-Winterbottom" },
            body: "https://studio.example/files/a-very-long-address-that-has-no-place-to-break-at-all",
            time: new Date(2026, 11, 9, 10, 15),
          },
          {
            id: "long-change",
            kind: "change",
            actor: { name: "Maximiliana Featherstonehaugh-Winterbottom" },
            verb: "changed the title to",
            object: "Migrate the client billing export to the multi-currency ledger",
            time: new Date(2026, 11, 9, 10, 20),
          },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const frame = view.getByTestId("narrow");
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    const field = view.getByRole("textbox");
    const before = field.clientHeight;
    await userEvent.click(field);
    await userEvent.keyboard("One{Enter}Two{Enter}Three{Enter}Four{Enter}Five");
    await waitFor(() => expect(field.clientHeight).toBeGreaterThan(before));
    await userEvent.keyboard("{Enter}@");
    const list = await within(document.body).findByRole("listbox");
    const box = canvasElement.querySelector(".vps-composer")?.getBoundingClientRect();
    await waitFor(() =>
      expect(Math.round(list.parentElement?.getBoundingClientRect().width ?? 0)).toBe(
        Math.round(box?.width ?? -1),
      ),
    );
  },
};
