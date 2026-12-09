// Prints what the story run covered, so that the CI log is the evidence (Linear PLT-68).
import type { Reporter, TestModule } from "vitest/node";
import type { StoryResult } from "./run-story";

declare module "vitest" {
  interface TaskMeta {
    story?: { id: string } & Partial<StoryResult>;
  }
}

export default class StoryTotals implements Reporter {
  onTestRunEnd(modules: readonly TestModule[]): void {
    const runs = modules.flatMap((module) =>
      [...module.children.allTests()].flatMap((test) => {
        const story = test.meta().story;
        return story ? [{ ...story, state: test.result().state }] : [];
      }),
    );
    const stories = new Set(runs.map((run) => run.id));
    const passed = runs.filter((run) => run.state === "passed");
    const plays = passed.filter((run) => run.play === "ran").length;
    const skipped = passed.filter((run) => run.play === "skipped");
    const failed = runs.filter((run) => run.state === "failed").length;

    console.log(
      [
        "",
        `Story totals: ${stories.size} stories, ${runs.length} story runs`,
        `  passed: ${passed.length} (axe: no violations), failed: ${failed}`,
        `  play functions passed: ${plays}, skipped (ci-skip-jsdom): ${skipped.length}`,
        ...[
          ...new Map(skipped.map((run) => [run.id, run.skipReason ?? ""])).entries(),
        ].map(([id, reason]) => `  skipped play: ${id} — ${reason}`),
      ].join("\n"),
    );
  }
}
