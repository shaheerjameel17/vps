import type { Meta, StoryObj } from "@storybook/react-vite";
import { HomePage } from "./Home";

const meta = {
  title: "Home",
  component: HomePage,
} satisfies Meta<typeof HomePage>;

export default meta;

export const Overview: StoryObj<typeof meta> = {};
