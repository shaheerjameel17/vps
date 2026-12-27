-- The companies that projects are for (DOM-003 §2).
create schema clients;
grant usage on schema clients to vps_app;

create table clients.client (
  id uuid primary key,
  org_id uuid not null,
  workspace_id uuid not null,
  public_id text not null unique,
  name text not null,
  code text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  default_currency text not null check (default_currency ~ '^[A-Z]{3}$'),
  timezone text not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, code),
  foreign key (org_id, workspace_id) references tenancy.workspace (org_id, id)
);
create index client_name on clients.client (org_id, name, id);

alter table clients.client enable row level security;
alter table clients.client force row level security;
create policy tenant on clients.client using (org_id = (select kernel.current_org_id()));
grant select, insert, update on clients.client to vps_app;

-- What other modules may join on (ARC-003 §3), with the rights and policies of who asks.
create view clients.client_directory with (security_invoker = true) as
  select org_id, id, public_id, name, code, status from clients.client;
grant select on clients.client_directory to vps_app;
