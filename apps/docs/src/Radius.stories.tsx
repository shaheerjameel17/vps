import type { Meta, StoryObj } from "@storybook/react-vite";
import { RadiusPage } from "./Radius";

const meta = {
  title: "Foundations/Radius",
  component: RadiusPage,
} satisfies Meta<typeof RadiusPage>;

export default meta;

export const Radius: StoryObj<typeof meta> = {};
