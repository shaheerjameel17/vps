import { messageOf } from "@vps/api-client/react";
import { InlineAlert, LoadingState } from "@vps/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Uses the token of an emailed link once, as soon as the page opens. */
export function OneTimeLink({
  token,
  action,
  pendingLabel,
  children,
  fallback,
}: {
  token: string;
  action: (token: string) => Promise<unknown>;
  pendingLabel: string;
  /** Shown when it worked. */
  children: ReactNode;
  /** Shown below the reason when it did not. */
  fallback?: ReactNode;
}) {
  const [outcome, setOutcome] = useState<{ error: string | null } | null>(null);
  // React runs an effect twice in development, and the token works once.
  const isUsed = useRef(false);
  useEffect(() => {
    if (isUsed.current) return;
    isUsed.current = true;
    action(token).then(
      () => setOutcome({ error: null }),
      (error: unknown) => setOutcome({ error: messageOf(error) }),
    );
  }, [action, token]);
  if (!outcome) return <LoadingState label={pendingLabel} shape="spinner" />;
  if (outcome.error === null) return children;
  return (
    <>
      <InlineAlert tone="danger" raisedBy="action" description={outcome.error} />
      {fallback}
    </>
  );
}
