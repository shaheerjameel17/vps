import type { Meta, StoryObj } from "@storybook/react-vite";
import { ApiConventionsPage } from "./ApiConventions";

const meta = {
  title: "Guides/API conventions",
  component: ApiConventionsPage,
} satisfies Meta<typeof ApiConventionsPage>;

export default meta;

export const ApiConventions: StoryObj<typeof meta> = {};
