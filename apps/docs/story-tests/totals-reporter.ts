// Prints what the story run covered, so that the CI log is the evidence (Linear PLT-68).
import type { Reporter, TestModule } from "vitest/node";
import type { StoryResult } from "./run-story";

declare module "vitest" {
  interface TaskMeta {
    story?: { id: string } & Partial<StoryResult>;
  }
}

type Contrast = NonNullable<StoryResult["contrast"]>;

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
    // Only the browser run measures colour contrast and runs the formerly skipped plays.
    const checked = passed.filter((run) => run.contrast);
    const sum = (count: (contrast: Contrast) => number) =>
      checked.reduce((total, run) => total + count(run.contrast as Contrast), 0);
    const reasons = new Map<string, number>();
    for (const run of checked) {
      for (const reason of run.contrast?.unmeasured ?? []) {
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      }
    }
    const browserOnly = passed.filter((run) => run.skippedInJsdom).length;
    const known = passed.flatMap((run) =>
      (run.knownContrast ?? []).map((pair) => `  known failure: ${run.id} — ${pair}`),
    );
    const browser =
      checked.length > 0
        ? [
            `  of which plays tagged ci-skip-jsdom: ${browserOnly}`,
            `  colour contrast: ${checked.length} story runs checked, ` +
              `${sum((c) => c.measured)} elements measured, ` +
              `${sum((c) => c.unmeasured.length)} axe could not measure`,
            ...[...reasons].map(
              ([reason, count]) => `    not measured: ${reason} ${count}`,
            ),
            `  known contrast failures: ${known.length}`,
            ...known,
          ]
        : [];

    console.log(
      [
        "",
        `Story totals: ${stories.size} stories, ${runs.length} story runs`,
        `  passed: ${passed.length} (axe: no unlisted violations), failed: ${failed}`,
        `  play functions passed: ${plays}, skipped (ci-skip-jsdom): ${skipped.length}`,
        ...browser,
        ...[
          ...new Map(skipped.map((run) => [run.id, run.skipReason ?? ""])).entries(),
        ].map(([id, reason]) => `  skipped play: ${id} — ${reason}`),
      ].join("\n"),
    );
  }
}
