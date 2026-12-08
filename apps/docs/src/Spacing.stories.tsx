import type { Meta, StoryObj } from "@storybook/react-vite";
import { SpacingPage } from "./Spacing";

const meta = {
  title: "Foundations/Spacing",
  component: SpacingPage,
} satisfies Meta<typeof SpacingPage>;

export default meta;

export const Spacing: StoryObj<typeof meta> = {};
