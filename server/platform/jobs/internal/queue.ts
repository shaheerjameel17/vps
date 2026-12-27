import type { z } from "zod";
import { newUuid, type UnitOfWork } from "../../kernel/public";
import type { DB } from "../db/types";

/**
 * A kind of job: its name (`module.what`), the version of its payload, and the payload. A
 * breaking change adds a new version beside the old one (ARC-004 §6).
 */
export type JobDefinition<Payload extends z.ZodType = z.ZodType> = {
  name: string;
  version: number;
  payload: Payload;
};

/** The envelope of ARC-004 §6. */
export type JobEnvelope<Payload> = {
  id: string;
  name: string;
  version: number;
  organizationId: string | null;
  workspaceId: string | null;
  aggregateId: string;
  actorId: string | null;
  correlationId: string;
  causationId: string | null;
  occurredAt: Date;
  attempt: number;
  payload: Payload;
};

export type JobHandler = {
  /** Unique; together with the job id it marks the work as done. */
  name: string;
  job: JobDefinition;
  /** Runs in the organization of the job. Its writes commit together with the marker. */
  handle: (unitOfWork: UnitOfWork, job: JobEnvelope<unknown>) => Promise<void>;
};

export function handleJob<Payload extends z.ZodType>(
  name: string,
  job: JobDefinition<Payload>,
  handle: (unitOfWork: UnitOfWork, job: JobEnvelope<z.output<Payload>>) => Promise<void>,
): JobHandler {
  return { name, job, handle: handle as JobHandler["handle"] };
}

/** Queues a job in the caller's transaction: no commit, no job (ADR-009 §2). */
export async function enqueue<Payload extends z.ZodType>(
  unitOfWork: UnitOfWork,
  job: JobDefinition<Payload>,
  options: { aggregateId: string; payload: z.input<Payload>; runAt?: Date },
): Promise<string> {
  const id = newUuid();
  await unitOfWork
    .tables<DB>()
    .insertInto("jobs.job")
    .values({
      id,
      orgId: unitOfWork.hasOrganization ? unitOfWork.organizationId : null,
      name: job.name,
      version: job.version,
      aggregateId: options.aggregateId,
      actorId: unitOfWork.actorId,
      correlationId: unitOfWork.requestId,
      payload: JSON.stringify(job.payload.parse(options.payload)),
      ...(options.runAt ? { runAt: options.runAt } : {}),
    })
    .execute();
  unitOfWork.hasQueuedJobs = true;
  return id;
}
