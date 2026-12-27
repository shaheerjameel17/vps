-- Background jobs, inserted in the business transaction (ADR-009 r2, ARC-004 §6).
create schema jobs;
grant usage on schema jobs to vps_app, vps_maintenance;

create table jobs.job (
  id uuid primary key,
  -- Null only for a job about a login, which belongs to no organization.
  org_id uuid,
  name text not null,
  version int not null,
  workspace_id uuid,
  aggregate_id uuid not null,
  actor_id uuid,
  correlation_id text not null,
  causation_id uuid,
  occurred_at timestamptz not null default now(),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'dead')),
  run_at timestamptz not null default now(),
  attempts int not null default 0,
  claim_id uuid,
  lease_until timestamptz,
  finished_at timestamptz,
  -- Where the last failure came from, never its message.
  last_error text,
  unique (org_id, id),
  check ((status = 'running') = (claim_id is not null and lease_until is not null))
);
create index job_due on jobs.job (run_at) where status in ('pending', 'running');

create table jobs.processed_job (
  handler_name text not null,
  job_id uuid not null references jobs.job (id),
  org_id uuid,
  processed_at timestamptz not null default now(),
  primary key (handler_name, job_id)
);

alter table jobs.job enable row level security;
alter table jobs.job force row level security;
create policy tenant on jobs.job for insert to vps_app
  with check (org_id is not distinct from (select kernel.current_org_id()));
-- Claiming works across organizations, so it has a role of its own that sees only this table.
create policy claiming on jobs.job to vps_maintenance using (true);

alter table jobs.processed_job enable row level security;
alter table jobs.processed_job force row level security;
create policy tenant on jobs.processed_job to vps_app
  using (org_id is not distinct from (select kernel.current_org_id()));

grant insert on jobs.job to vps_app;
grant select, insert on jobs.processed_job to vps_app;
grant select, update (status, run_at, attempts, claim_id, lease_until, finished_at, last_error)
  on jobs.job to vps_maintenance;
