import type { Meta, StoryObj } from "@storybook/react-vite";
import { TokenCheck } from "./TokenCheck";

const meta = {
  title: "Foundations/Token check",
  component: TokenCheck,
  tags: ["autodocs"],
} satisfies Meta<typeof TokenCheck>;

export default meta;

export const Overview: StoryObj<typeof meta> = {};
