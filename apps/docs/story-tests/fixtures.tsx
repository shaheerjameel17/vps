// Stories that are broken on purpose, for self-test.run.tsx. They are outside src/, so
// neither Storybook nor the story run loads them.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

export const meta: Meta = {
  title: "Self-test/Fixtures",
  render: () => <button type="button">Save</button>,
};

export const Passing: StoryObj = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("Save");
  },
};

export const ThrowingPlay: StoryObj = {
  play: () => {
    throw new Error("deliberate play failure");
  },
};

export const FailingExpectation: StoryObj = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("Delete");
  },
};

export const AxeViolation: StoryObj = {
  render: () => <button type="button" />,
};

export const SkippedWithoutReason: StoryObj = {
  tags: ["ci-skip-jsdom"],
};
