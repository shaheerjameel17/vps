import type { Meta, StoryObj } from "@storybook/react-vite";
import { DensityPage } from "./Density";

const meta = {
  title: "Foundations/Density",
  component: DensityPage,
} satisfies Meta<typeof DensityPage>;

export default meta;

export const Density: StoryObj<typeof meta> = {};
