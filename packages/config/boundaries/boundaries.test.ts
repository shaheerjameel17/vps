import { cruise } from "dependency-cruiser";
import { describe, expect, it } from "vitest";
import config from "./dependency-cruiser.mjs";

// Runs the real rules against a fixture tree laid out like the repository.
async function checkFixture(
  name: "allowed" | "forbidden",
  targets: string[] = ["server"],
) {
  const { output, exitCode } = await cruise(targets, {
    ...config.options,
    baseDir: `${import.meta.dirname}/fixtures/${name}`,
    ruleSet: { forbidden: config.forbidden },
    validate: true,
    outputType: "err-long",
  });
  return { report: String(output), errors: exitCode };
}

describe("ENG-001 §2 module boundaries", () => {
  it("passes imports of another module's public/ folder and of own internal/", async () => {
    const { report, errors } = await checkFixture("allowed");
    expect(errors, report).toBe(0);
  });

  it("fails an import of another module's internal/ with a readable message", async () => {
    const { report, errors } = await checkFixture("forbidden", ["server"]);
    expect(errors).toBe(1);
    expect(report).toContain("module-public-only");
    expect(report).toContain("server/vps/alpha/internal/consumer.ts");
    expect(report).toContain("server/vps/beta/internal/secret.ts");
    expect(report).toContain("Import another module only through its public/ folder");
  });

  it("forbids React Aria, React Stately and Lucide outside packages/ui, and direct Lucide outside the icon registry (PLT-89 A2)", async () => {
    const { report, errors } = await checkFixture("forbidden", [
      "server",
      "apps",
      "packages",
    ]);
    expect(errors).toBeGreaterThan(0);
    expect(report).toContain("module-public-only");
    expect(report).toContain(
      "react-aria-ui-only: apps/web/bad-aria.ts → react-aria-components",
    );
    expect(report).toContain("react-aria-ui-only: apps/web/bad-aria.ts → react-aria");
    expect(report).toContain(
      "react-aria-ui-only: apps/web/bad-aria.ts → @react-aria/utils",
    );
    expect(report).toContain("react-aria-ui-only: apps/web/bad-aria.ts → react-stately");
    expect(report).toContain("lucide-ui-only: apps/web/bad-lucide.ts → lucide-react");
    expect(report).toContain(
      "lucide-icon-registry-only: packages/ui/src/components/bad-lucide.ts → lucide-react",
    );
  });
});
