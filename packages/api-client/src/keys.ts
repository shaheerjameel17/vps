import type { QueryDefinition, QueryKey } from "@vps/contracts";
import type { QueryInput } from "./client";

/** Hierarchical query keys, all below their organization (ARC-002 §5). */
export const keys = {
  organization: (organizationId: string | null) => ["org", organizationId] as const,
  /** Every query with this name, whatever its input: what `invalidates` names. */
  all: (organizationId: string | null, key: QueryKey) =>
    [...keys.organization(organizationId), key] as const,
  query: <D extends QueryDefinition>(
    organizationId: string | null,
    definition: D,
    input: QueryInput<D>,
  ) => [...keys.all(organizationId, definition.key), input] as const,
};
