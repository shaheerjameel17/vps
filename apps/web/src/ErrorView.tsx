import { ApiError } from "@vps/api-client";
import { messageOf } from "@vps/api-client/react";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ErrorState, NoPermissionState } from "@vps/ui";
import { startOver } from "./navigation";
import { NotFound } from "./NotFound";
import { StatePage } from "./StatePage";

/** What a route shows in its place when it fails. */
export function ErrorView({ error }: ErrorComponentProps) {
  const { reset } = useQueryErrorResetBoundary();
  const router = useRouter();
  const code = error instanceof ApiError ? error.code : null;

  if (code === "NOT_FOUND" || code === "VALIDATION_FAILED") return <NotFound />;
  if (code === "FORBIDDEN") {
    return (
      <StatePage name="No access">
        <NoPermissionState
          title="You do not have access to this page"
          description="Ask an Owner or an Admin of your organization."
        />
      </StatePage>
    );
  }
  if (code === "ORGANIZATION_MISMATCH") return <OtherOrganization />;
  return (
    <StatePage name="Something went wrong">
      <ErrorState
        title="This page could not be loaded"
        description={messageOf(error)}
        raisedBy="system"
        onRetry={() => {
          reset();
          void router.invalidate();
        }}
      />
    </StatePage>
  );
}

/** Another tab switched. This one stays out of the new organization until it is reloaded. */
export function OtherOrganization() {
  return (
    <StatePage name="Something went wrong">
      <ErrorState
        title="You switched to another organization"
        description="This happened in another tab. Continue there, or open the other organization here too."
        raisedBy="system"
        retryLabel="Open it here"
        onRetry={() => startOver("/")}
      />
    </StatePage>
  );
}
