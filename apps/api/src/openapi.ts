import { OpenAPIHono, z } from "@hono/zod-openapi";
import {
  commandResponse,
  commands,
  errorCodes,
  errorEnvelopeSchema,
  headers,
  idempotencyKeyField,
  queries,
  type ErrorCode,
} from "@vps/contracts";

const json = <Schema extends z.ZodType>(schema: Schema) => ({
  content: { "application/json": { schema } },
});

const errorEnvelope = errorEnvelopeSchema.meta({ id: "Error" });

/** The answers every endpoint shares, and the business errors of this one, by status. */
function errorResponses(own: readonly ErrorCode[]) {
  const shared: ErrorCode[] = [
    "VALIDATION_FAILED",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "ACCESS_ENDED",
    "ORGANIZATION_MISMATCH",
    "INTERNAL",
  ];
  const byStatus = new Map<number, ErrorCode[]>();
  for (const code of new Set([...shared, ...own])) {
    const { status } = errorCodes[code];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  return Object.fromEntries(
    [...byStatus].map(([status, codes]) => [
      status,
      { description: codes.join(", "), ...json(errorEnvelope) },
    ]),
  );
}

const organizationHeader = (isRequired: boolean) => ({
  [headers.organization]: isRequired ? z.uuid() : z.uuid().optional(),
});

/** OpenAPI 3.1 from the same definitions that validate and type every call (ADR-010). */
export function buildOpenApi() {
  const { openAPIRegistry, getOpenAPI31Document } = new OpenAPIHono();
  for (const command of commands) {
    openAPIRegistry.registerPath({
      method: "post",
      path: `/v1/commands/${command.name}`,
      operationId: command.name,
      summary: command.summary,
      "x-access": command.access,
      request: {
        headers: z.object({
          [headers.idempotencyKey]: idempotencyKeyField,
          ...organizationHeader(command.scope === "organization"),
        }),
        body: { required: true, ...json(command.input) },
      },
      responses: {
        200: { description: "Done", ...json(commandResponse(command.result)) },
        ...errorResponses(["IDEMPOTENCY_CONFLICT", ...command.errors]),
      },
    });
  }
  for (const query of queries) {
    const parts = [...query.path.matchAll(/\{(\w+)\}/g)].map((match) => String(match[1]));
    const fields = Object.entries(query.input.shape);
    openAPIRegistry.registerPath({
      method: "get",
      path: query.path,
      operationId: query.key,
      summary: query.summary,
      "x-access": query.access,
      request: {
        headers: z.object(organizationHeader(query.scope === "organization")),
        params: z.object(
          Object.fromEntries(fields.filter(([name]) => parts.includes(name))),
        ),
        query: z.object(
          Object.fromEntries(fields.filter(([name]) => !parts.includes(name))),
        ),
      },
      responses: {
        200: { description: "Found", ...json(query.result) },
        ...errorResponses(parts.length > 0 ? ["NOT_FOUND"] : []),
      },
    });
  }
  return getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Vulto for Professional Services", version: "1" },
  });
}
