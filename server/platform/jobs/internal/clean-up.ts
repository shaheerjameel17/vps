import { sql } from "kysely";
import type { OldRows } from "../../kernel/public";

/** Finished jobs, each with its marks of being processed. A dead job stays (ARC-004 §6). */
export const oldJobRows: readonly OldRows[] = [
  {
    name: "jobs.job",
    deleteSome: (limit) => sql`
      with old as materialized (
        select id from jobs.job
        where status = 'done' and finished_at < kernel.clean_up_before('finished_job')
        order by finished_at limit ${limit}
      ), marks as (
        delete from jobs.processed_job where job_id in (select id from old)
      )
      delete from jobs.job where id in (select id from old)`,
  },
];
