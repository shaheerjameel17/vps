import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatusStepper } from "@vps/ui";
import { expect, within } from "storybook/test";
import { StatusStepperPage, timesheetSteps } from "./StatusStepper";

const meta = {
  title: "Components/Status stepper",
  component: StatusStepper,
  args: {
    "aria-label": "Timesheet status",
    steps: timesheetSteps,
    currentStep: "submitted",
  },
  argTypes: {
    currentStep: { control: "inline-radio", options: timesheetSteps.map(({ id }) => id) },
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof StatusStepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <StatusStepperPage />,
};

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole("list", { name: "Timesheet status" });
    const steps = within(list).getAllByRole("listitem");
    await expect(steps.map((step) => step.textContent)).toEqual([
      "Open, done",
      "Submitted",
      "Approved",
    ]);
    await expect(steps.map((step) => step.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
    ]);
    await expect(within(list).queryByRole("button")).toBeNull();
  },
};
