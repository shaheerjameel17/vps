// One test per story export, in one theme and density. The four *.run.tsx files that call
// this are separate so that Vitest runs the combinations in parallel.
import type { Meta, StoryObj } from "@storybook/react-vite";
import { isExportStory } from "storybook/internal/csf";
import { describe, expect, it } from "vitest";
import type { Appearance } from "../.storybook/appearance";
import { runStory, type Environment } from "./run-story";

type StoryModule = { default: Meta } & Record<string, StoryObj>;

const modules = import.meta.glob<StoryModule>("../src/**/*.stories.tsx", {
  eager: true,
});

export function defineStoryTests(
  appearance: Appearance,
  environmentOf?: (storyId: string) => Environment,
): void {
  describe(`${appearance.theme} ${appearance.density}`, () => {
    it("finds the stories", () => {
      expect(Object.keys(modules).length).toBeGreaterThan(0);
    });

    for (const [path, { default: meta, ...stories }] of Object.entries(modules)) {
      describe(meta.title ?? path, () => {
        for (const [name, story] of Object.entries(stories)) {
          // Storybook's own rule for which exports are stories (includeStories and so on).
          if (!isExportStory(name, meta)) continue;
          it(name, async ({ task }) => {
            // Read by totals-reporter.ts. Set first, so that a failed story counts too.
            const id = `${meta.title}/${name}`;
            task.meta.story = { id };
            const environment = environmentOf?.(id);
            Object.assign(
              task.meta.story,
              await runStory(meta, story, name, appearance, environment),
            );
          });
        }
      });
    }
  });
}
