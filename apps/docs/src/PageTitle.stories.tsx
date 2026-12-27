import type { Meta, StoryObj } from "@storybook/react-vite";
import { PageTitle } from "@vps/ui";
import { expect, userEvent, within } from "storybook/test";
import { clientsTitle, PageFrame, PageTitlePage } from "./PageTitle";

const meta = {
  title: "Patterns/Page title",
  component: PageTitle,
  args: clientsTitle,
  argTypes: { actions: { control: false } },
  parameters: { layout: "padded" },
} satisfies Meta<typeof PageTitle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <PageTitlePage />,
};

/** A level 1 heading, and the action as the only tab stop. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    await expect(view.getByRole("heading", { level: 1, name: "Clients" })).toBeVisible();
    await userEvent.tab();
    await expect(view.getByRole("button", { name: "New client" })).toHaveFocus();
  },
};

const textBox = (element: Element) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
};

const layoutPlay = {
  tags: ["ci-skip-jsdom"],
  parameters: { layout: "padded", ciSkipJsdom: "Needs layout: it measures boxes." },
};

const linesUp =
  (edge: "left" | "right"): NonNullable<Story["play"]> =>
  async ({ canvasElement }) => {
    const view = within(canvasElement);
    const crumb = within(view.getByRole("navigation", { name: "Breadcrumb" }));
    const title = textBox(view.getByRole("heading", { level: 1 }));
    await expect(title[edge]).toBeCloseTo(textBox(crumb.getByText("Clients"))[edge], 0);
    // The action is on the title's line, at the other end.
    const action = view.getByRole("button", { name: "New client" });
    await expect(action.getBoundingClientRect().top).toBeLessThan(title.bottom);
  };

/** The title starts where the breadcrumb starts. */
export const UnderTheBreadcrumb: Story = {
  ...layoutPlay,
  name: "Under the breadcrumb",
  render: (args) => (
    <PageFrame>
      <PageTitle {...args} />
    </PageFrame>
  ),
  play: linesUp("left"),
};

export const RightToLeft: Story = {
  ...layoutPlay,
  name: "Right to left",
  render: (args) => (
    <PageFrame dir="rtl">
      <PageTitle {...args} />
    </PageFrame>
  ),
  play: linesUp("right"),
};

/** Where there is no room, the actions go below, and a long title wraps. */
export const Narrow: Story = {
  ...layoutPlay,
  args: { title: "Tasks of Harbour Logistics platform audit" },
  render: (args) => (
    <div style={{ inlineSize: "min(100%, var(--size-overlay-dialog-sm))" }}>
      <PageTitle {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const title = view.getByRole("heading", { level: 1 }).getBoundingClientRect();
    const action = view.getByRole("button").getBoundingClientRect();
    await expect(action.top).toBeGreaterThanOrEqual(title.bottom);
    await expect(action.left).toBeCloseTo(title.left, 0);
  },
};
