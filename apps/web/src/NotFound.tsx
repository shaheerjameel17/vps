import { CircleAlert, EmptyState } from "@vps/ui";
import { StatePage } from "./StatePage";

/** The same page for an unknown address and for a record one may not see (ADR-011 §4). */
export function NotFound() {
  return (
    <StatePage name="Not found">
      <EmptyState
        icon={CircleAlert}
        title="Page not found"
        description="There is nothing at this address, or you do not have access to it."
        link={{ label: "Go to the first page", href: "/" }}
      />
    </StatePage>
  );
}
