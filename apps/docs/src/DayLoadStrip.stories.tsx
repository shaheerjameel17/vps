import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, DayLoadStrip, Dialog } from "@vps/ui";
import { expect, userEvent, within } from "storybook/test";
import { DayLoadStripPage, stripDays, StripFrame, stripProjects } from "./DayLoadStrip";

const meta = {
  title: "Components/Day load strip",
  component: DayLoadStrip,
  args: {
    "aria-label": "Bilal Ahmed, 14 to 27 December",
    days: stripDays(2),
    projects: stripProjects,
  },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <StripFrame>
        <Story />
      </StripFrame>
    ),
  ],
} satisfies Meta<typeof DayLoadStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  decorators: [],
  render: () => <DayLoadStripPage />,
};

export const TwoWeeks: Story = {
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const over = view.getByRole("list", { name: "Over capacity" });
    await expect(over).toHaveTextContent("Wed 16 Dec +1 h");
    await expect(
      view.getByText(/^Wed 16 Dec: 9 h of 8 h, .*Harbour audit \(new\) 3 h/),
    ).toBeInTheDocument();
    await expect(view.getByText("Fri 25 Dec: Public holiday")).toBeInTheDocument();
  },
};

export const SixWeeks: Story = {
  args: { "aria-label": "Bilal Ahmed, 14 December to 24 January", days: stripDays(6) },
};

/** Six weeks in a `lg` dialog: nothing is cut and the dialog does not scroll sideways. */
export const InDialog: Story = {
  tags: ["ci-skip-jsdom"],
  parameters: {
    ciSkipJsdom: "Needs layout: jsdom has no widths, so an overflow cannot be measured.",
  },
  render: (args) => (
    <Dialog
      title="Allocate Bilal Ahmed"
      size="lg"
      trigger={<Button>Allocate</Button>}
      footer={<Button variant="primary">Allocate</Button>}
    >
      <DayLoadStrip {...args} days={stripDays(6)} />
    </Dialog>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Allocate" }),
    );
    const strip = await within(document.body).findByRole("group", {
      name: /^Bilal Ahmed/,
    });
    await expect(strip.scrollWidth).toBeLessThanOrEqual(strip.clientWidth);
    const body = strip.parentElement as HTMLElement;
    await expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);
  },
};
