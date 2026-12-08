import type { Meta, StoryObj } from "@storybook/react-vite";
import { ColourPage } from "./Colour";

const meta = {
  title: "Foundations/Colour",
  component: ColourPage,
} satisfies Meta<typeof ColourPage>;

export default meta;

export const Colour: StoryObj<typeof meta> = {};
