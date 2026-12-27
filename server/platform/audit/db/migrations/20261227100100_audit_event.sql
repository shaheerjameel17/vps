-- Append-only record of every command (ARC-004 §7). No names, emails or secrets.
create schema audit;
grant usage on schema audit to vps_app;

create table audit.audit_event (
  id uuid primary key,
  org_id uuid not null,
  actor_type text not null check (actor_type in ('user', 'system')),
  actor_id uuid,
  command text not null,
  target_ids uuid[] not null,
  -- Field name to {from, to}, or to true when the value is personal or secret.
  changes jsonb not null,
  request_id text not null,
  occurred_at timestamptz not null default now(),
  unique (org_id, id),
  check ((actor_type = 'user') = (actor_id is not null))
);
create index audit_event_newest on audit.audit_event (org_id, occurred_at desc);

alter table audit.audit_event enable row level security;
alter table audit.audit_event force row level security;
create policy tenant on audit.audit_event
  using (org_id = (select kernel.current_org_id()));
-- No update and no delete: the log only grows.
grant select, insert on audit.audit_event to vps_app;
