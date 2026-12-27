import * as clients from "./clients";
import type { CommandDefinition, QueryDefinition } from "./define";
import * as delivery from "./delivery";
import * as people from "./people";
import * as staffing from "./staffing";
import * as tenancy from "./tenancy";

/** The modules of the product, by the name they have in code. */
export const modules = { tenancy, people, clients, delivery, staffing };

const definitions = Object.values(modules)
  .flatMap((module) => Object.values(module) as unknown[])
  .filter(
    (entry): entry is CommandDefinition | QueryDefinition =>
      typeof entry === "object" &&
      entry !== null &&
      "kind" in entry &&
      (entry.kind === "command" || entry.kind === "query"),
  );

/** Every command and query of the product: the API, OpenAPI and the test suites read these. */
export const commands: readonly CommandDefinition[] = definitions.filter(
  (entry) => entry.kind === "command",
);
export const queries: readonly QueryDefinition[] = definitions.filter(
  (entry) => entry.kind === "query",
);
