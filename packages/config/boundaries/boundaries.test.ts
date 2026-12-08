import { cruise } from "dependency-cruiser";
import { describe, expect, it } from "vitest";
import config from "./dependency-cruiser.mjs";

// Runs the real rules against a fixture tree laid out like the repository.
async function checkFixture(name: "allowed" | "forbidden") {
  const { output, exitCode } = await cruise(["server"], {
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
    const { report, errors } = await checkFixture("forbidden");
    expect(errors).toBe(1);
    expect(report).toContain("module-public-only");
    expect(report).toContain("server/vps/alpha/internal/consumer.ts");
    expect(report).toContain("server/vps/beta/internal/secret.ts");
    expect(report).toContain("Import another module only through its public/ folder");
  });
});
