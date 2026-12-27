import type {
  auth,
  CommandDefinition,
  CommandResponse,
  ErrorCode,
  ErrorEnvelope,
  QueryDefinition,
} from "@vps/contracts";
import { headers } from "@vps/contracts/requests";
import type { z } from "zod";
import { limitMessage, signInMessage } from "./messages";

/** What the server answered, or `NETWORK` when no answer arrived. */
export class ApiError extends Error {
  override name = "ApiError";
  readonly code: ErrorCode | "NETWORK";
  readonly status: number;
  readonly details: Record<string, unknown>;
  readonly isRetryable: boolean;

  constructor(
    status: number,
    error: Omit<ErrorEnvelope["error"], "code"> & { code: ErrorCode | "NETWORK" },
  ) {
    super(messageOf(error));
    this.code = error.code;
    this.status = status;
    this.details = error.details;
    this.isRetryable = error.retryable;
  }
}

type AnyError = Pick<ErrorEnvelope["error"], "message" | "details"> & { code: string };
function messageOf({ code, message, details }: AnyError): string {
  if (code === "AUTHENTICATION_FAILED") return signInMessage(details.reason);
  if (code === "RATE_LIMITED") return limitMessage(details.retryAfterSeconds);
  return message;
}

export type ApiClientOptions = {
  fetch?: typeof fetch;
  /** The organization this tab believes is active; sent with every request (PLT-162). */
  organizationId: () => string | null;
  /** Called when an answer shows that the person's roles or status changed. */
  onMembershipChange?: () => void;
};

export type CommandInput<D extends CommandDefinition> = z.input<D["input"]>;
export type CommandResult<D extends CommandDefinition> = z.output<D["result"]>;
export type QueryInput<D extends QueryDefinition> = z.input<D["input"]>;
export type QueryResult<D extends QueryDefinition> = z.output<D["result"]>;

export type ApiClient = ReturnType<typeof createApiClient>;

const retryDelays = [300, 1200];

/** A typed client over the definitions of `@vps/contracts` (ADR-010). Same origin only. */
export function createApiClient(options: ApiClientOptions) {
  const send = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  let membershipVersion: string | null = null;

  async function request(path: string, init: RequestInit): Promise<unknown> {
    const requestHeaders = new Headers(init.headers);
    const organizationId = options.organizationId();
    if (organizationId) requestHeaders.set(headers.organization, organizationId);
    let response: Response;
    try {
      response = await send(path, { ...init, headers: requestHeaders });
    } catch {
      throw new ApiError(0, {
        code: "NETWORK",
        message: "The server could not be reached.",
        details: {},
        retryable: true,
      });
    }
    noticeMembership(response);
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) return body;
    const envelope = body as ErrorEnvelope | null;
    throw new ApiError(
      response.status,
      envelope?.error ?? {
        code: "INTERNAL",
        message: "The server gave an answer that could not be read.",
        details: {},
        retryable: response.status >= 500,
      },
    );
  }

  function noticeMembership(response: Response): void {
    const version = response.headers.get(headers.membershipVersion);
    if (version === null || version === membershipVersion) return;
    const isChange = membershipVersion !== null;
    membershipVersion = version;
    if (isChange) options.onMembershipChange?.();
  }

  return {
    /** Signing in and everything around it. The cookie does the rest. */
    async auth<Input extends z.ZodType, Result extends z.ZodType>(
      endpoint: auth.AuthEndpoint<Input, Result>,
      input: z.input<Input>,
    ): Promise<z.output<Result>> {
      const init = {
        method: endpoint.method,
        ...(endpoint.method === "GET"
          ? {}
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(input),
            }),
      };
      return (await request(`/v1/auth${endpoint.path}`, init)) as z.output<Result>;
    },

    async query<D extends QueryDefinition>(
      definition: D,
      input: QueryInput<D>,
      init: { signal?: AbortSignal } = {},
    ): Promise<QueryResult<D>> {
      const url = queryUrl(definition, input as Record<string, unknown>);
      return (await request(url, { method: "GET", ...init })) as QueryResult<D>;
    },

    /** One key per call: a retry after a lost answer reuses it, so nothing runs twice. */
    async command<D extends CommandDefinition>(
      definition: D,
      input: CommandInput<D>,
      { idempotencyKey = crypto.randomUUID() }: { idempotencyKey?: string } = {},
    ): Promise<CommandResponse<CommandResult<D>>> {
      const init = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [headers.idempotencyKey]: idempotencyKey,
        },
        body: JSON.stringify(input),
      };
      for (let attempt = 0; ; attempt += 1) {
        try {
          return (await request(
            `/v1/commands/${definition.name}`,
            init,
          )) as CommandResponse<CommandResult<D>>;
        } catch (error) {
          const delay = retryDelays[attempt];
          const mayRetry =
            error instanceof ApiError &&
            error.isRetryable &&
            error.code !== "RATE_LIMITED";
          if (delay === undefined || !mayRetry) throw error;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    },
  };
}

function queryUrl(definition: QueryDefinition, input: Record<string, unknown>): string {
  const search = new URLSearchParams();
  let path: string = definition.path;
  for (const [name, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const part = `{${name}}`;
    if (path.includes(part)) path = path.replace(part, encodeURIComponent(String(value)));
    else search.set(name, String(value));
  }
  return search.size > 0 ? `${path}?${search}` : path;
}
