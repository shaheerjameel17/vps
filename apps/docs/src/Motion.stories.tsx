import type { Meta, StoryObj } from "@storybook/react-vite";
import { MotionPage } from "./Motion";

const meta = {
  title: "Foundations/Motion",
  component: MotionPage,
} satisfies Meta<typeof MotionPage>;

export default meta;

export const Motion: StoryObj<typeof meta> = {};
