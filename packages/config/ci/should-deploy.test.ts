// Unit tests for the Docs production deploy gate (Linear PLT-89 C1, audit A-19, ADR-012).
import { describe, expect, it } from "vitest";
import { evaluateDeployGate } from "../../../scripts/ci/should-deploy.mjs";

const TIP = "6302ef2db006cc98552dbe7e7944b112f12a7aae";
const OLDER = "4776e85000000000000000000000000000000000";

describe("PLT-89 C1 docs-production deploy gate (should-deploy.mjs)", () => {
  it("deploys when workflow_run is a successful push to main matching the tip and secrets exist", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: false,
      workflowRun: {
        event: "push",
        head_branch: "main",
        conclusion: "success",
        head_sha: TIP,
      },
    });
    expect(decision).toMatchObject({
      deploy: true,
      dryRun: false,
      fail: false,
      commitSha: TIP,
    });
  });

  it("skips cleanly when workflow_run was triggered by a pull_request (even though github.ref is main)", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: false,
      workflowRun: {
        event: "pull_request",
        head_branch: "feature-branch",
        conclusion: "success",
        head_sha: OLDER,
      },
    });
    expect(decision).toMatchObject({ deploy: false, fail: false });
    expect(decision.reason).toContain("not 'push'");
  });

  it("skips cleanly when workflow_run head_branch is not main", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: false,
      workflowRun: {
        event: "push",
        head_branch: "release/v1",
        conclusion: "success",
        head_sha: TIP,
      },
    });
    expect(decision).toMatchObject({ deploy: false, fail: false });
    expect(decision.reason).toContain("not 'main'");
  });

  it("skips cleanly when CI conclusion is failure (failing main commit is never deployed)", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: false,
      workflowRun: {
        event: "push",
        head_branch: "main",
        conclusion: "failure",
        head_sha: TIP,
      },
    });
    expect(decision).toMatchObject({ deploy: false, fail: false });
    expect(decision.reason).toContain("not 'success'");
  });

  it("skips cleanly when a slow older CI run finishes after a newer main commit", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: false,
      workflowRun: {
        event: "push",
        head_branch: "main",
        conclusion: "success",
        head_sha: OLDER,
      },
    });
    expect(decision).toMatchObject({ deploy: false, fail: false });
    expect(decision.reason).toContain("no longer the tip of main");
  });

  it("fails loudly when Cloudflare secrets are missing on a qualifying main CI run", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_run",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: false,
      dryRun: false,
      workflowRun: {
        event: "push",
        head_branch: "main",
        conclusion: "success",
        head_sha: TIP,
      },
    });
    expect(decision).toMatchObject({ deploy: false, fail: true });
    expect(decision.reason).toContain("CLOUDFLARE_API_TOKEN");
  });

  it("supports workflow_dispatch with dry_run: true on main tip", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_dispatch",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: true,
    });
    expect(decision).toMatchObject({
      deploy: true,
      dryRun: true,
      fail: false,
      commitSha: TIP,
    });
    expect(decision.reason).toContain("dry-run");
  });

  it("fails workflow_dispatch when run from a non-main branch", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_dispatch",
      ref: "refs/heads/plt-89",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: true,
      dryRun: true,
    });
    expect(decision).toMatchObject({ deploy: false, fail: true });
    expect(decision.reason).toContain("refs/heads/main");
  });

  it("fails workflow_dispatch when Cloudflare secrets are missing", () => {
    const decision = evaluateDeployGate({
      eventName: "workflow_dispatch",
      ref: "refs/heads/main",
      sha: TIP,
      mainTipSha: TIP,
      secretsAvailable: false,
      dryRun: false,
    });
    expect(decision).toMatchObject({ deploy: false, fail: true });
    expect(decision.reason).toContain("CLOUDFLARE_API_TOKEN");
  });
});
