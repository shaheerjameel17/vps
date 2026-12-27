import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  EmptyState,
  ErrorState,
  Inbox,
  ListTodo,
  NoPermissionState,
  Search,
} from "@vps/ui";
import { stateSizes } from "@vps/ui/internal";
import { expect, fn, userEvent, within } from "storybook/test";
import { EmptyStatePage } from "./EmptyState";
import { EmptyList, EmptyPage, EmptyPeople, Frame } from "./states-examples";

const meta = {
  title: "Components/Empty state",
  component: EmptyState,
  args: {
    icon: ListTodo,
    title: "No tasks yet",
    description: "Tasks you are given show here.",
    size: "page",
    action: { label: "New task", onAction: () => {} },
  },
  argTypes: {
    icon: {
      control: "select",
      options: ["ListTodo", "Inbox", "Search"],
      mapping: { ListTodo, Inbox, Search },
    },
    title: { control: "text" },
    description: { control: "text" },
    size: { control: "inline-radio", options: stateSizes },
    action: { control: "object" },
    link: { control: "object" },
    headingLevel: { control: "inline-radio", options: [1, 2, 3, 4] },
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <EmptyStatePage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

/** The state is all the page shows, so its title is the page's level 1 heading. */
export const WholePage: Story = {
  parameters: { layout: "padded" },
  args: { headingLevel: 1 },
  play: async ({ canvasElement }) => {
    const headings = within(canvasElement).getAllByRole("heading");
    await expect(headings).toHaveLength(1);
    await expect(headings[0]).toHaveAccessibleName("No tasks yet");
    await expect(headings[0]?.tagName).toBe("H1");
  },
};

const looks = ["font", "letterSpacing", "color", "margin", "blockSize"] as const;
const levels = [1, 2] as const;
const text = { title: "Nothing here", description: "The same words at each level." };

/** The level is for assistive technology: each page state's title looks the same at 1 and 2. */
export const LevelsLookTheSame: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: { layout: "padded", ciSkipJsdom: "Compares computed styles." },
  render: () => (
    <>
      {levels.map((headingLevel) => (
        <div key={headingLevel}>
          <EmptyState {...text} icon={Inbox} headingLevel={headingLevel} />
          <ErrorState {...text} onRetry={() => {}} headingLevel={headingLevel} />
          <NoPermissionState {...text} headingLevel={headingLevel} />
        </div>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const look = (level: number) =>
      within(canvasElement)
        .getAllByRole("heading", { level })
        .map((title) => {
          const style = getComputedStyle(title);
          return looks.map((name) => style[name]);
        });
    await expect(look(1)).toHaveLength(3);
    await expect(look(1)).toEqual(look(2));
  },
};

const onPage = fn();

/** A page state: a heading, the primary action and the link, in that order by Tab. */
export const PageSize: Story = {
  parameters: { layout: "padded" },
  render: () => <EmptyPage onAction={onPage} />,
  play: async ({ canvasElement }) => {
    onPage.mockClear();
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Your inbox is clear" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("status")).toBeNull();
    await userEvent.tab();
    const action = canvas.getByRole("button", { name: "Open my work" });
    await expect(action).toHaveFocus();
    await expect(action).toHaveAttribute("data-variant", "primary");
    await userEvent.keyboard("{Enter}");
    await expect(onPage).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "About the inbox" })).toHaveFocus();
  },
};

const onList = fn();

/** The action inside an empty list is reachable and works by keyboard. */
export const InAList: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <EmptyList onAction={onList} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    onList.mockClear();
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No tasks yet")).toBeVisible();
    const action = canvas.getByRole("button", { name: "New task" });
    await expect(action).toHaveAttribute("data-variant", "secondary");
    // With no rows the list itself takes no focus: the action is the first stop.
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onList).toHaveBeenCalledTimes(1);
  },
};

const onTable = fn();

/** The same in an empty table's body, under its header. */
export const InATable: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Frame>
      <EmptyPeople onAction={onTable} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    onTable.mockClear();
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nobody is booked")).toBeVisible();
    const action = canvas.getByRole("button", { name: "Book people" });
    for (let press = 0; press < 6 && document.activeElement !== action; press++) {
      await userEvent.tab();
    }
    await expect(action).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(onTable).toHaveBeenCalledTimes(1);
  },
};
