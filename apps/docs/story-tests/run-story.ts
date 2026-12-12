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
 * this tag and says why in `parameters.ciSkipJsdom`. The jsdom run leaves its play
 * function out and the browser run (`pnpm test:browser`) runs it. Every story is rendered
 * and checked by axe in both.
 */
export const skipPlayTag = "ci-skip-jsdom";

export interface StoryResult {
  /** "skipped": left to the browser run. "jsdom": left to the jsdom run. */
  play: "ran" | "skipped" | "jsdom" | "none";
  skipReason?: string;
  /** Whether axe ran on this story run (false for jsdom non-default smoke runs; PLT-112). */
  axe?: boolean;
  /** Elements axe judged for colour contrast, and could not judge. Browser run only. */
  contrast?: { measured: number; unmeasured: string[] };
  /** Colour-contrast violations that are listed as known failures. */
  knownContrast?: string[];
}

export interface AxeViolation {
  id: string;
  help: string;
  nodes: { target: unknown[]; html: string; any?: { data?: unknown }[] }[];
}

export interface Environment {
  /**
   * A real browser has layout. It runs the plays tagged ci-skip-jsdom and only those; the
   * jsdom run has all the others.
   */
  hasLayout: boolean;
  /**
   * Whether to run play functions on each story. Defaults to true. Set to false for jsdom
   * render-only smoke runs on the non-default appearances (PLT-112).
   */
  play?: boolean;
  /**
   * Whether to run axe on each story. Defaults to true. Set to false for jsdom smoke runs
   * on the non-default appearances; the browser run keeps axe and contrast on all four
   * (PLT-112).
   */
  axe?: boolean;
  /** Takes the violations that are known and listed, and returns the rest. */
  triage?: (violations: AxeViolation[]) => {
    unexpected: string[];
    known: string[];
  };
}

const jsdom: Environment = { hasLayout: false, play: true, axe: true };

interface AxeReport {
  type: string;
  result: {
    error?: unknown;
    violations?: AxeViolation[];
    passes?: AxeViolation[];
    incomplete?: AxeViolation[];
  };
}

export async function runStory(
  meta: Meta,
  story: StoryObj,
  exportName: string,
  appearance: Appearance,
  environment: Environment = jsdom,
): Promise<StoryResult> {
  const tagged = [...(meta.tags ?? []), ...(story.tags ?? [])].includes(skipPlayTag);
  const reason = story.parameters?.["ciSkipJsdom"] as string | undefined;
  if (tagged !== Boolean(reason)) {
    throw new Error(`The ${skipPlayTag} tag and parameters.ciSkipJsdom go together.`);
  }

  const runAxe = environment.axe !== false;
  // Each play runs in one of the two runs: in the browser if tagged, in jsdom if not.
  const runsHere = environment.play !== false && tagged === environment.hasLayout;
  const storyWithOverrides: StoryObj = {
    ...story,
    ...(runsHere ? {} : { play: async () => {} }),
    ...(runAxe
      ? {}
      : {
          parameters: {
            ...story.parameters,
            a11y: {
              ...(story.parameters?.["a11y"] as Record<string, unknown> | undefined),
              test: "off",
            },
          },
        }),
  };
  const composed = composeStory(
    storyWithOverrides,
    meta,
    { initialGlobals: { ...appearance } },
    exportName,
  );
  addons.getChannel().emit(GLOBALS_UPDATED, { globals: { ...appearance } });
  const { theme, density } = document.documentElement.dataset;
  if (theme !== appearance.theme || density !== appearance.density) {
    throw new Error(`The page is ${theme}/${density}, not the appearance under test.`);
  }

  let known: string[] = [];
  let contrast: StoryResult["contrast"];
  const canvas = document.body.appendChild(document.createElement("div"));
  try {
    await composed.run({ canvasElement: canvas });

    if (runAxe) {
      const reports = composed.reporting.reports as AxeReport[];
      const axe = reports.find((report) => report.type === "a11y");
      if (!axe) throw new Error("axe did not run on this story.");
      if (axe.result.error) throw axe.result.error;
      const violations = axe.result.violations ?? [];
      const triaged = environment.triage?.(violations) ?? {
        unexpected: violations.map(describeViolation),
        known: [],
      };
      known = triaged.known;
      if (environment.hasLayout) {
        contrast = {
          measured:
            contrastResults(axe.result.passes).length +
            contrastResults(violations).length,
          // axe's own reason for each, such as "bgGradient" or "shortTextContent".
          unmeasured: contrastResults(axe.result.incomplete).map(
            (node) =>
              (node.any?.[0]?.data as { messageKey?: string })?.messageKey ?? "unknown",
          ),
        };
      }
      if (triaged.unexpected.length > 0) {
        throw new Error(`axe violations:\n${triaged.unexpected.join("\n")}`);
      }
    }
  } finally {
    cleanup();
    document.body.replaceChildren();
    document.body.removeAttribute("style");
  }

  const play =
    !tagged && !story.play && !meta.play
      ? "none"
      : runsHere
        ? "ran"
        : tagged
          ? "skipped"
          : "jsdom";
  return {
    play,
    ...(runAxe ? {} : { axe: false }),
    ...(play === "skipped" ? { skipReason: reason ?? "" } : {}),
    ...(contrast ? { contrast } : {}),
    ...(known.length > 0 ? { knownContrast: known } : {}),
  };
}

function contrastResults(results: AxeViolation[] = []) {
  return results
    .filter((result) => result.id === "color-contrast")
    .flatMap((result) => result.nodes);
}

export function describeViolation(violation: AxeViolation): string {
  return (
    `${violation.id}: ${violation.help}\n` +
    violation.nodes.map((node) => `    ${node.html}`).join("\n")
  );
}
