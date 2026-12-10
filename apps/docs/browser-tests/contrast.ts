// Colour contrast in the browser run (Linear PLT-80). A violation fails the run unless it is
// listed here, by story, mode and colour pair. PLT-80 changes no token: PLT-92 fixes the
// listed ones and removes their entries, which the run forces, because an entry that no
// longer occurs fails too.
import type { Appearance } from "../.storybook/appearance";
import {
  describeViolation,
  type AxeViolation,
  type Environment,
} from "../story-tests/run-story";

interface ContrastData {
  fgColor: string;
  bgColor: string;
  contrastRatio: number;
  expectedContrastRatio: string;
}

export interface KnownContrast {
  /** The story, as "Title/ExportName". */
  story: string;
  /** "light comfortable" and so on. */
  mode: string;
  /** "foreground on background ratio", as `pairOf` writes it. */
  pair: string;
  reason: string;
}

export const knownContrast: readonly KnownContrast[] = [];

function pairOf(data: ContrastData | undefined): string {
  if (!data?.fgColor) return "unknown pair";
  return `${data.fgColor} on ${data.bgColor} ${data.contrastRatio}:1`;
}

export function browserEnvironment(
  appearance: Appearance,
  known: readonly KnownContrast[] = knownContrast,
): (storyId: string) => Environment {
  const mode = `${appearance.theme} ${appearance.density}`;
  return (storyId) => ({
    hasLayout: true,
    triage(violations: AxeViolation[]) {
      const listed = new Set(
        known
          .filter((entry) => entry.story === storyId && entry.mode === mode)
          .map((entry) => entry.pair),
      );
      const found = new Set<string>();
      const unexpected: string[] = [];
      for (const violation of violations) {
        if (violation.id !== "color-contrast") {
          unexpected.push(describeViolation(violation));
          continue;
        }
        for (const node of violation.nodes) {
          const pair = pairOf(node.any?.[0]?.data as ContrastData | undefined);
          if (listed.has(pair)) found.add(pair);
          else unexpected.push(`color-contrast [${mode}] ${pair}\n    ${node.html}`);
        }
      }
      for (const pair of listed) {
        if (!found.has(pair)) {
          unexpected.push(`Known contrast failure no longer occurs; remove it: ${pair}`);
        }
      }
      return { unexpected, known: [...found] };
    },
  });
}
