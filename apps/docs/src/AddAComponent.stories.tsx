import type { Meta, StoryObj } from "@storybook/react-vite";
import { AddAComponentPage } from "./AddAComponent";

const meta = {
  title: "Guides/Add a component",
  component: AddAComponentPage,
} satisfies Meta<typeof AddAComponentPage>;

export default meta;

export const AddAComponent: StoryObj<typeof meta> = {};
