import type { Meta, StoryObj } from "@storybook/react-vite";
import { ElevationPage } from "./Elevation";

const meta = {
  title: "Foundations/Elevation",
  component: ElevationPage,
} satisfies Meta<typeof ElevationPage>;

export default meta;

export const Elevation: StoryObj<typeof meta> = {};
