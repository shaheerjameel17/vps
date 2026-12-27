import type { CommandDefinition, QueryDefinition } from "./define";
import * as tenancy from "./tenancy";

const definitions = Object.values(tenancy).filter(
  (entry): entry is Extract<(typeof tenancy)[keyof typeof tenancy], { kind: string }> =>
    typeof entry === "object" && "kind" in entry,
);

/** Every command and query of the product: the API, OpenAPI and the test suites read these. */
export const commands: readonly CommandDefinition[] = definitions.filter(
  (entry) => entry.kind === "command",
);
export const queries: readonly QueryDefinition[] = definitions.filter(
  (entry) => entry.kind === "query",
);
