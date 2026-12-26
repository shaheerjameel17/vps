import type { Meta, StoryObj } from "@storybook/react-vite";
import { LabelChip } from "@vps/ui";
import { labelChipColors } from "@vps/ui/internal";
import { expect, within } from "storybook/test";
import {
  LabelChipKindsInBothThemes,
  LabelChipPage,
  LabelChipSurfaceMatrix,
} from "./LabelChip";

const meta = {
  title: "Components/Label chip",
  component: LabelChip,
  args: { children: "Design", color: "1" },
  argTypes: {
    children: { control: "text", name: "text" },
    color: { control: "select", options: labelChipColors },
    leading: { control: false },
  },
} satisfies Meta<typeof LabelChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <LabelChipPage />,
};

export const Playground: Story = { parameters: { layout: "padded" } };

export const SurfaceMatrix: Story = {
  parameters: { layout: "padded" },
  render: () => <LabelChipSurfaceMatrix />,
};

/** A dot, an icon or an avatar before the text; only the text is read (§22.5). */
export const DotIconOrAvatar: Story = {
  parameters: { layout: "padded" },
  render: () => <LabelChipKindsInBothThemes />,
  play: async ({ canvasElement }) => {
    const light = within(
      within(canvasElement).getByRole("group", { name: "light theme" }),
    );
    const chip = (name: string) =>
      light.getByText(name).closest(".vps-label-chip") as HTMLElement;
    await expect(chip("Finance").querySelector(".vps-label-chip__dot")).not.toBeNull();
    for (const name of ["Delivery team", "Harbour audit", "Ayesha Khan"]) {
      await expect(chip(name).querySelector(".vps-label-chip__dot")).toBeNull();
      await expect(chip(name).querySelector(".vps-label-chip__leading")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    }
    await expect(light.queryByRole("img")).toBeNull();
  },
};

/** The chip is text, not a control: it has no role and takes no focus. */
export const StaticText: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Design")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
