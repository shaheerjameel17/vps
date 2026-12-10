export interface WorkflowRunFixture {
  event?: string;
  head_branch?: string;
  conclusion?: string | null;
  head_sha?: string;
}

export interface DeployGateInput {
  eventName: string;
  ref: string;
  sha: string;
  mainTipSha: string;
  secretsAvailable: boolean;
  dryRun: boolean;
  workflowRun?: WorkflowRunFixture;
}

export interface DeployGateDecision {
  deploy: boolean;
  dryRun: boolean;
  fail: boolean;
  commitSha: string;
  reason: string;
}

export function evaluateDeployGate(input: DeployGateInput): DeployGateDecision;
