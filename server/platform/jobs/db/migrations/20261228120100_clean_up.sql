-- Finished jobs go after a while, dead ones never (PLT-169).
create index job_finished on jobs.job (finished_at) where status = 'done';

-- The policy "claiming" lets this role reach every job, so these narrow it.
create policy only_old on jobs.job as restrictive for delete to vps_maintenance
  using (status = 'done' and finished_at < kernel.clean_up_before('finished_job'));
-- A job that has ended stays as it ended, and ends now: nobody makes one old by hand.
create policy only_open on jobs.job as restrictive for update to vps_maintenance
  using (status in ('pending', 'running'))
  with check (finished_at is null or finished_at = now());
grant delete on jobs.job to vps_maintenance;

create policy cleaning on jobs.processed_job to vps_maintenance
  using (exists (
    select from jobs.job
    where job.id = job_id and job.status = 'done'
      and job.finished_at < kernel.clean_up_before('finished_job')
  ));
grant select (job_id), delete on jobs.processed_job to vps_maintenance;
-- For the reference from processed_job, when a job goes.
create index processed_job_job on jobs.processed_job (job_id);
