import type { Meta, StoryObj } from "@storybook/react-vite";
import { HowToConsumePage } from "./HowToConsume";

const meta = {
  title: "Guides/How to consume",
  component: HowToConsumePage,
} satisfies Meta<typeof HowToConsumePage>;

export default meta;

export const HowToConsume: StoryObj<typeof meta> = {};
