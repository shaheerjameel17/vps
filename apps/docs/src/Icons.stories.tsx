import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconsPage } from "./Icons";

const meta = {
  title: "Foundations/Icons",
  component: IconsPage,
} satisfies Meta<typeof IconsPage>;

export default meta;

export const Icons: StoryObj<typeof meta> = {};

export const SearchTyped: StoryObj<typeof meta> = { args: { initialQuery: "arrow" } };

export const NoMatch: StoryObj<typeof meta> = { args: { initialQuery: "zzz" } };
