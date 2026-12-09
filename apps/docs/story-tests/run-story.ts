// Runs one story: render, play function, then axe (Linear PLT-68).
//
// Failures are taken from the thrown error and from the axe report, never from Storybook's
// `storyFinished` event, which reports success after a play function has thrown (PLT-78).
import { composeStory } from "@storybook/react-vite";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cleanup } from "@testing-library/react";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";
import type { Appearance } from "../.storybook/appearance";

/**
 * A story whose play function needs something jsdom does not have, such as layout, carries
 * this tag and says why in `parameters.ciSkipJsdom`. Only the play function is left out:
 * the story is still rendered and checked by axe.
 */
export const skipPlayTag = "ci-skip-jsdom";

export interface StoryResult {
  play: "ran" | "skipped" | "none";
  skipReason?: string;
}

interface AxeReport {
  type: string;
  result: {
    error?: unknown;
    violations?: {
      id: string;
      help: string;
      nodes: { target: unknown[]; html: string }[];
    }[];
  };
}

export async function runStory(
  meta: Meta,
  story: StoryObj,
  exportName: string,
  appearance: Appearance,
): Promise<StoryResult> {
  const tagged = [...(meta.tags ?? []), ...(story.tags ?? [])].includes(skipPlayTag);
  const reason = story.parameters?.["ciSkipJsdom"] as string | undefined;
  if (tagged !== Boolean(reason)) {
    throw new Error(`The ${skipPlayTag} tag and parameters.ciSkipJsdom go together.`);
  }

  const composed = composeStory(
    tagged ? { ...story, play: async () => {} } : story,
    meta,
    { initialGlobals: { ...appearance } },
    exportName,
  );
  addons.getChannel().emit(GLOBALS_UPDATED, { globals: { ...appearance } });
  const { theme, density } = document.documentElement.dataset;
  if (theme !== appearance.theme || density !== appearance.density) {
    throw new Error(`The page is ${theme}/${density}, not the appearance under test.`);
  }

  const canvas = document.body.appendChild(document.createElement("div"));
  try {
    await composed.run({ canvasElement: canvas });

    const reports = composed.reporting.reports as AxeReport[];
    const axe = reports.find((report) => report.type === "a11y");
    if (!axe) throw new Error("axe did not run on this story.");
    if (axe.result.error) throw axe.result.error;
    const violations = axe.result.violations ?? [];
    if (violations.length > 0) {
      const detail = violations.map(
        (violation) =>
          `${violation.id}: ${violation.help}\n` +
          violation.nodes.map((node) => `    ${node.html}`).join("\n"),
      );
      throw new Error(`axe violations:\n${detail.join("\n")}`);
    }
  } finally {
    cleanup();
    document.body.replaceChildren();
    document.body.removeAttribute("style");
  }

  if (tagged) return { play: "skipped", skipReason: reason ?? "" };
  return { play: story.play || meta.play ? "ran" : "none" };
}
