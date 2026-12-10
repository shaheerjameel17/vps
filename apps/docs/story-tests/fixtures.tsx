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

// The rest are for browser-tests/self-test.run.tsx, which has layout and painting.

export const LowContrast: StoryObj = {
  render: () => <p style={{ color: "#999999", background: "#ffffff" }}>Faint words</p>,
};

export const TaggedThrowingPlay: StoryObj = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "A fixture." },
  play: () => {
    throw new Error("deliberate tagged play failure");
  },
};

export const PaintedPage: StoryObj = {
  tags: ["ci-skip-jsdom"],
  parameters: { ciSkipJsdom: "A fixture." },
  play: async () => {
    const page = getComputedStyle(document.body);
    await expect(page.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await expect(page.backgroundColor).not.toBe("rgb(255, 255, 255)");
    await expect(document.fonts.check("1rem Geist")).toBe(true);
  },
};
