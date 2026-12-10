// Deploy gate for `.github/workflows/docs-production.yml` (Linear PLT-89 C1, audit A-19, ADR-012).
// Pure decision logic is exported as `evaluateDeployGate` for unit testing with event fixtures.
// When run directly in GitHub Actions, reads the event payload + env vars, queries
// `GET /repos/<repo>/commits/main` to confirm the commit is still the tip of `main`,
// writes outputs to `$GITHUB_OUTPUT`, and exits non-zero only on misconfiguration errors
// (wrong ref on manual dispatch, missing secrets, API failure).
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Evaluates whether `docs-production.yml` should proceed to build/deploy.
 * @param {{
 *   eventName: string;
 *   ref: string;
 *   sha: string;
 *   mainTipSha: string;
 *   secretsAvailable: boolean;
 *   dryRun: boolean;
 *   workflowRun?: {
 *     event?: string;
 *     head_branch?: string;
 *     conclusion?: string | null;
 *     head_sha?: string;
 *   };
 * }} input
 */
export function evaluateDeployGate(input) {
  const { eventName, ref, sha, mainTipSha, secretsAvailable, dryRun, workflowRun } =
    input;

  if (!mainTipSha) {
    return {
      deploy: false,
      dryRun: false,
      fail: true,
      commitSha: "",
      reason: "error: could not determine the current tip commit of main.",
    };
  }

  if (eventName === "workflow_run") {
    if (!workflowRun) {
      return {
        deploy: false,
        dryRun: false,
        fail: true,
        commitSha: "",
        reason: "error: workflow_run payload is missing.",
      };
    }
    if (workflowRun.event !== "push") {
      return {
        deploy: false,
        dryRun: false,
        fail: false,
        commitSha: "",
        reason: `skip: CI workflow_run event is '${workflowRun.event ?? ""}', not 'push'.`,
      };
    }
    if (workflowRun.head_branch !== "main") {
      return {
        deploy: false,
        dryRun: false,
        fail: false,
        commitSha: "",
        reason: `skip: CI workflow_run head_branch is '${workflowRun.head_branch ?? ""}', not 'main'.`,
      };
    }
    if (workflowRun.conclusion !== "success") {
      return {
        deploy: false,
        dryRun: false,
        fail: false,
        commitSha: "",
        reason: `skip: CI workflow conclusion is '${workflowRun.conclusion ?? "none"}', not 'success'.`,
      };
    }
    if (!workflowRun.head_sha) {
      return {
        deploy: false,
        dryRun: false,
        fail: true,
        commitSha: "",
        reason: "error: workflow_run.head_sha is missing.",
      };
    }
    if (workflowRun.head_sha !== mainTipSha) {
      return {
        deploy: false,
        dryRun: false,
        fail: false,
        commitSha: "",
        reason: `skip: CI commit ${workflowRun.head_sha.slice(0, 7)} is no longer the tip of main (${mainTipSha.slice(0, 7)}).`,
      };
    }
    if (!secretsAvailable) {
      return {
        deploy: false,
        dryRun: false,
        fail: true,
        commitSha: workflowRun.head_sha,
        reason:
          "error: CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID is not available to this run.",
      };
    }
    return {
      deploy: true,
      dryRun: false,
      fail: false,
      commitSha: workflowRun.head_sha,
      reason: `deploy: CI succeeded on current main tip ${workflowRun.head_sha.slice(0, 7)}.`,
    };
  }

  if (eventName === "workflow_dispatch") {
    if (ref !== "refs/heads/main") {
      return {
        deploy: false,
        dryRun: Boolean(dryRun),
        fail: true,
        commitSha: "",
        reason: `error: This workflow deploys only from refs/heads/main, not from ${ref || "(empty)"}.`,
      };
    }
    if (!sha) {
      return {
        deploy: false,
        dryRun: Boolean(dryRun),
        fail: true,
        commitSha: "",
        reason: "error: github.sha is missing.",
      };
    }
    if (sha !== mainTipSha) {
      return {
        deploy: false,
        dryRun: Boolean(dryRun),
        fail: false,
        commitSha: "",
        reason: `skip: dispatch commit ${sha.slice(0, 7)} is not the current tip of main (${mainTipSha.slice(0, 7)}).`,
      };
    }
    if (!secretsAvailable) {
      return {
        deploy: false,
        dryRun: Boolean(dryRun),
        fail: true,
        commitSha: sha,
        reason:
          "error: CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID is not available to this run.",
      };
    }
    return {
      deploy: true,
      dryRun: Boolean(dryRun),
      fail: false,
      commitSha: sha,
      reason: dryRun
        ? `dry-run: gate passed on current main tip ${sha.slice(0, 7)}; will build and verify without calling wrangler deploy.`
        : `deploy: manual dispatch approved on current main tip ${sha.slice(0, 7)}.`,
    };
  }

  return {
    deploy: false,
    dryRun: false,
    fail: true,
    commitSha: "",
    reason: `error: unsupported trigger event '${eventName}'.`,
  };
}

/** Fetches the current tip SHA of `main` from the GitHub REST API. */
async function fetchMainTipSha(repository, token, apiUrl) {
  const url = `${apiUrl.replace(/\/$/, "")}/repos/${repository}/commits/main`;
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`GET ${url} failed with HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!data || typeof data.sha !== "string" || !data.sha) {
    throw new Error(`GET ${url} returned no commit sha`);
  }
  return data.sha;
}

async function main() {
  const eventName = process.env.GITHUB_EVENT_NAME ?? "";
  const ref = process.env.GITHUB_REF ?? "";
  const sha = process.env.GITHUB_SHA ?? "";
  const repository = process.env.GITHUB_REPOSITORY ?? "";
  const eventPath = process.env.GITHUB_EVENT_PATH ?? "";
  const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";
  const token = process.env.GITHUB_TOKEN ?? "";
  const secretsAvailable = process.env.SECRETS_AVAILABLE === "true";
  const dryRun = process.env.DRY_RUN === "true";

  const payload = eventPath ? JSON.parse(readFileSync(eventPath, "utf8")) : {};
  const mainTipSha =
    process.env.MAIN_TIP_SHA || (await fetchMainTipSha(repository, token, apiUrl));

  const decision = evaluateDeployGate({
    eventName,
    ref,
    sha,
    mainTipSha,
    secretsAvailable,
    dryRun,
    workflowRun: payload.workflow_run,
  });

  console.log(decision.reason);

  const outputFile = process.env.GITHUB_OUTPUT;
  if (outputFile) {
    appendFileSync(
      outputFile,
      [
        `deploy=${decision.deploy}`,
        `dry_run=${decision.dryRun}`,
        `commit_sha=${decision.commitSha}`,
        `reason=${decision.reason.replace(/\r?\n/g, " ")}`,
      ].join("\n") + "\n",
    );
  }

  if (decision.fail) {
    console.error(`::error title=Docs production gate failed::${decision.reason}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
