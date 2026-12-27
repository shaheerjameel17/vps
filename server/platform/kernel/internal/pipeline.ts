import type {
  Capability,
  CommandDefinition,
  CommandResponse,
  QueryDefinition,
  Role,
} from "@vps/contracts";
import { idempotencyKeyField } from "@vps/contracts";
import type { RawBuilder } from "kysely";
import type { z } from "zod";
import type { Clock } from "./clock";
import type { Database, UnitOfWork } from "./database";
import { AppError, parseInput } from "./errors";
import { claimIdempotencyKey, storeResponse } from "./idempotency";
import type { CountAttempt } from "./limits";

/** The signed-in session, read from the database on every request (ARC-007 §2). */
export type Session = {
  id: string;
  userId: string;
  activeOrganizationId: string | null;
};

export type Membership = {
  organizationId: string;
  personId: string;
  roles: Role[];
  version: number;
};

/** Who is asking: DOM-009 decides from this and nothing else. */
export type Actor = { userId: string; membership: Membership | null };

/** An actor inside an organization. */
export type MemberActor = { userId: string; membership: Membership };

type HandlerContext<Definition> = {
  unitOfWork: UnitOfWork;
  session: Session;
  clock: Clock;
  /** Always a member when the definition's scope is "organization". */
  actor: Definition extends { scope: "organization" } ? MemberActor : Actor;
};

/** Which fields changed. A personal or secret value is `true`: changed, value left out. */
export type AuditChanges = Record<string, true | { from?: unknown; to: unknown }>;
export type AuditEntry = { targetIds: string[]; changes: AuditChanges };

export type CommandOutcome<Definition extends CommandDefinition> = {
  result: z.input<Definition["result"]>;
  audit: AuditEntry;
  versions?: Record<string, number>;
  warnings?: CommandResponse<unknown>["warnings"];
};

export type RegisteredCommand = {
  definition: CommandDefinition;
  handle: (
    context: HandlerContext<CommandDefinition>,
    input: unknown,
  ) => Promise<CommandOutcome<CommandDefinition>>;
};
export type RegisteredQuery = {
  definition: QueryDefinition;
  handle: (context: HandlerContext<QueryDefinition>, input: unknown) => Promise<unknown>;
};

/** Binds a handler to its definition. The types make the audit entry compulsory. */
export function handleCommand<Definition extends CommandDefinition>(
  definition: Definition,
  handle: (
    context: HandlerContext<Definition>,
    input: z.output<Definition["input"]>,
  ) => Promise<CommandOutcome<Definition>>,
): RegisteredCommand {
  return { definition, handle: handle as unknown as RegisteredCommand["handle"] };
}

export function handleQuery<Definition extends QueryDefinition>(
  definition: Definition,
  handle: (
    context: HandlerContext<Definition>,
    input: z.output<Definition["input"]>,
  ) => Promise<z.input<Definition["result"]>>,
): RegisteredQuery {
  return { definition, handle: handle as unknown as RegisteredQuery["handle"] };
}

/** What other modules supply, so that the kernel imports none of them. */
export type PipelinePorts = {
  loadMembership: (unitOfWork: UnitOfWork) => Promise<Membership | null>;
  /** Whether the actor holds the capability at all; handlers check the record itself. */
  holds: (actor: Actor, capability: Capability) => boolean;
  /** The insert of the audit row, which goes out in one statement with the response. */
  auditStatement: (
    unitOfWork: UnitOfWork,
    event: AuditEntry & { command: string },
  ) => RawBuilder<unknown>;
};

export type PipelineRequest = {
  session: Session | null;
  /** The organization the client believes is active. */
  claimedOrganizationId: string | null;
  requestId: string;
  input: unknown;
};

export type Execution<Response> = {
  response: Response;
  membershipVersion: number | null;
  hasQueuedJobs: boolean;
};

type Dependencies = { database: Database; clock: Clock; ports: PipelinePorts };
type CommandDependencies = Dependencies & { countAttempt: CountAttempt };

/** The one path for every change (ARC-003 §4). Any failure rolls all of it back. */
export async function executeCommand(
  { database, clock, ports, countAttempt }: CommandDependencies,
  { definition, handle }: RegisteredCommand,
  request: PipelineRequest & { idempotencyKey: string | null },
): Promise<Execution<CommandResponse<unknown>>> {
  // Before anything can refuse it, so that every attempt counts.
  if (request.session) await countAttempt(database, "command", request.session.userId);
  const { session, organizationId } = authenticate(definition, request);
  const key = idempotencyKeyField.safeParse(request.idempotencyKey);
  if (!key.success) {
    throw new AppError("VALIDATION_FAILED", {
      issues: [
        { path: "Idempotency-Key", message: "Send a key of 16 to 64 characters." },
      ],
    });
  }
  const input = parseInput(definition.input, request.input);
  return database.transaction(
    { organizationId, userId: session.userId, requestId: request.requestId },
    async (unitOfWork) => {
      const actor = await authorize(definition, session, unitOfWork, ports);
      const claim = await claimIdempotencyKey(unitOfWork, {
        key: key.data,
        command: definition.name,
        input,
      });
      const membershipVersion = actor.membership?.version ?? null;
      if (claim.replay) {
        return { response: claim.replay, membershipVersion, hasQueuedJobs: false };
      }
      const outcome = await handle({ unitOfWork, session, clock, actor }, input);
      const response: CommandResponse<unknown> = {
        result: outcome.result,
        versions: outcome.versions ?? {},
        warnings: outcome.warnings ?? [],
        invalidates: [...definition.invalidates],
      };
      const audit = ports.auditStatement(unitOfWork, {
        command: definition.name,
        ...outcome.audit,
      });
      await storeResponse(unitOfWork, claim, response, audit);
      return { response, membershipVersion, hasQueuedJobs: unitOfWork.hasQueuedJobs };
    },
  );
}

/** Reads run in a read-only transaction, so a query can never change anything. */
export async function executeQuery(
  { database, clock, ports }: Dependencies,
  { definition, handle }: RegisteredQuery,
  request: PipelineRequest,
): Promise<Execution<unknown>> {
  const { session, organizationId } = authenticate(definition, request);
  const input = parseInput(definition.input, request.input);
  return database.transaction(
    {
      organizationId,
      userId: session.userId,
      requestId: request.requestId,
      readOnly: true,
    },
    async (unitOfWork) => {
      const actor = await authorize(definition, session, unitOfWork, ports);
      return {
        response: await handle({ unitOfWork, session, clock, actor }, input),
        membershipVersion: actor.membership?.version ?? null,
        hasQueuedJobs: false,
      };
    },
  );
}

/** The organization comes from the session; the client only confirms it (ADR-011 §4). */
function authenticate(
  definition: CommandDefinition | QueryDefinition,
  { session, claimedOrganizationId }: PipelineRequest,
): { session: Session; organizationId: string | null } {
  if (!session) throw new AppError("UNAUTHENTICATED");
  if (definition.scope === "user") return { session, organizationId: null };
  const { activeOrganizationId } = session;
  if (activeOrganizationId === null || claimedOrganizationId !== activeOrganizationId) {
    throw new AppError("ORGANIZATION_MISMATCH");
  }
  return { session, organizationId: activeOrganizationId };
}

/** The membership is read inside the transaction, so a removed member stops at once. */
async function authorize(
  definition: CommandDefinition | QueryDefinition,
  session: Session,
  unitOfWork: UnitOfWork,
  ports: PipelinePorts,
): Promise<MemberActor> {
  const membership =
    definition.scope === "organization" ? await ports.loadMembership(unitOfWork) : null;
  const actor: Actor = { userId: session.userId, membership };
  if (definition.scope === "organization" && !membership)
    throw new AppError("ACCESS_ENDED");
  const { access } = definition;
  const isAllowed =
    access === "signed-in"
      ? definition.scope === "user"
      : access === "member"
        ? membership !== null
        : ports.holds(actor, access);
  if (!isAllowed) throw new AppError("FORBIDDEN");
  return actor as MemberActor;
}
