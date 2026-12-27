-- Tenant context (ADR-005) and idempotency (DOM-010 I-CMD-1).
create schema kernel;
grant usage on schema kernel to vps_app, vps_maintenance;

-- Null when the setting is absent or empty, so a policy that compares with it matches no row.
create function kernel.current_org_id() returns uuid
  language sql stable parallel safe
  return nullif(current_setting('app.org_id', true), '')::uuid;

create function kernel.current_user_id() returns uuid
  language sql stable parallel safe
  return nullif(current_setting('app.user_id', true), '')::uuid;

create table kernel.idempotency_key (
  id uuid primary key,
  -- Null for a command that has no organization yet: then the key belongs to the person.
  org_id uuid,
  user_id uuid not null,
  key text not null check (char_length(key) between 16 and 64),
  command text not null,
  payload_hash text not null,
  response jsonb,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index idempotency_key_org_key on kernel.idempotency_key (org_id, key)
  where org_id is not null;
create unique index idempotency_key_user_key on kernel.idempotency_key (user_id, key)
  where org_id is null;

alter table kernel.idempotency_key enable row level security;
alter table kernel.idempotency_key force row level security;
create policy tenant on kernel.idempotency_key
  using (
    org_id = (select kernel.current_org_id())
    or (org_id is null and user_id = (select kernel.current_user_id()))
  );
grant select, insert, update on kernel.idempotency_key to vps_app;
