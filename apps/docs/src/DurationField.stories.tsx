import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Button, DurationField } from "@vps/ui";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { FieldFrame } from "./component-page";
import { DurationFieldPage, DurationFieldStateMatrix } from "./DurationField";

const framed: Decorator = (Story) => (
  <FieldFrame>
    <Story />
  </FieldFrame>
);

const meta = {
  title: "Components/Duration field",
  component: DurationField,
  args: {
    label: "Estimate",
    description: "Type 1:30, 1.5 (hours), or 90m.",
    placeholder: "1:30, 1.5, or 90m",
    onChange: fn(),
  },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    errorMessage: { control: "text" },
    placeholder: { control: "text" },
    min: { control: "number" },
    max: { control: "number" },
    allowsNegative: { control: "boolean" },
    isRequired: { control: "boolean" },
    isDisabled: { control: "boolean" },
    isReadOnly: { control: "boolean" },
    isInvalid: { control: "boolean" },
  },
} satisfies Meta<typeof DurationField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <DurationFieldPage />,
};

export const Playground: Story = {
  parameters: { layout: "padded" },
  decorators: [framed],
};

export const StateMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <DurationFieldStateMatrix />,
};

/** Tab reaches the field, typing `1:30` and blurring commits 90 minutes and formats as `1 h 30 m`. */
export const KeyboardWalkthrough: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.type(input, "1:30");
    await userEvent.tab();
    await expect(input).toHaveValue("1 h 30 m");
    await expect(args.onChange).toHaveBeenCalledWith(90);
  },
};

/** Invalid input shows an error on blur and keeps the typed text for correction. */
export const InvalidInput: Story = {
  decorators: [framed],
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.tab();
    await userEvent.type(input, "abc");
    await userEvent.tab();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveValue("abc");
    await expect(input).toHaveAccessibleDescription(/1:30, 1\.5, or 90m/);
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

/** Typing a valid duration and pressing Enter commits canonical integer minutes on submit. */
export const EnterSubmit: Story = {
  decorators: [framed],
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        event.currentTarget.dataset.submitted = String(data.get("estimateMinutes"));
      }}
    >
      <DurationField {...args} name="estimateMinutes" defaultValue={30} />
      <Button type="submit">Save</Button>
    </form>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const form = canvasElement.querySelector("form") as HTMLFormElement;
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.clear(input);
    await userEvent.type(input, "90m{Enter}");
    await expect(form.dataset.submitted).toBe("90");
    await expect(input).toHaveValue("1 h 30 m");
    await expect(args.onChange).toHaveBeenCalledWith(90);
  },
};

/** A form that keeps the minutes in its own state saves what was typed, not the value before it. */
export const ControlledEnterSubmit: Story = {
  decorators: [framed],
  render: function ControlledForm(args) {
    const [minutes, setMinutes] = useState<number | null>(30);
    const [saved, setSaved] = useState<number | null>(null);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(minutes);
        }}
      >
        <DurationField {...args} value={minutes} onChange={setMinutes} />
        <Button type="submit">Save</Button>
        <p>Saved minutes: {saved ?? "none"}</p>
      </form>
    );
  },
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.clear(input);
    await userEvent.type(input, "2:30{Enter}");
    await expect(await view.findByText("Saved minutes: 150")).toBeInTheDocument();
    await expect(input).toHaveValue("2 h 30 m");
  },
};

/** `allowsNegative` takes a reduction, such as a change to an hours budget. */
export const NegativeChange: Story = {
  decorators: [framed],
  args: {
    label: "Change to the budget",
    description: "Type 8h to add hours, or -8h to take them away.",
    placeholder: "8h or -8h",
    allowsNegative: true,
  },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("textbox", {
      name: "Change to the budget",
    });
    await userEvent.type(input, "-8h");
    await userEvent.tab();
    await expect(input).toHaveValue("−8 h");
    await expect(args.onChange).toHaveBeenCalledWith(-480);
  },
};

/** Submitting an invalid draft with Enter blocks submission and displays the FieldShell error. */
export const InvalidEnterSubmit: Story = {
  decorators: [framed],
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.currentTarget.dataset.submitted = "unexpected";
      }}
    >
      <DurationField {...args} name="estimateMinutes" defaultValue={30} />
      <Button type="submit">Save</Button>
    </form>
  ),
  play: async ({ canvasElement, args }) => {
    const view = within(canvasElement);
    const form = canvasElement.querySelector("form") as HTMLFormElement;
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.clear(input);
    await userEvent.type(input, "abc{Enter}");
    await expect(form.dataset.submitted).toBeUndefined();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveValue("abc");
    await expect(input).toHaveAccessibleDescription(/1:30, 1\.5, or 90m/);
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

/** Resetting the owning form restores defaultValue, clears draft/error, and resets FormData. */
export const FormReset: Story = {
  decorators: [framed],
  render: (args) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <DurationField {...args} name="estimateMinutes" defaultValue={60} />
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const form = canvasElement.querySelector("form") as HTMLFormElement;
    const input = view.getByRole("textbox", { name: "Estimate" });
    await userEvent.clear(input);
    await userEvent.type(input, "nope");
    await userEvent.tab();
    await expect(input).toHaveAttribute("aria-invalid", "true");

    await userEvent.click(view.getByRole("button", { name: "Reset" }));
    await expect(input).not.toHaveAttribute("aria-invalid");
    await expect(input).toHaveValue("1 h");
    await expect(new FormData(form).get("estimateMinutes")).toBe("60");
  },
};
