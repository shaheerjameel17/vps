import type { Meta, StoryObj } from "@storybook/react-vite";
import { TypePage } from "./Type";

const meta = {
  title: "Foundations/Type",
  component: TypePage,
} satisfies Meta<typeof TypePage>;

export default meta;

export const Type: StoryObj<typeof meta> = {};
