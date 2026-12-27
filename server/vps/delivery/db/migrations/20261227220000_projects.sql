-- Projects and who works on them (DOM-003 §3).
create schema delivery;
grant usage on schema delivery to vps_app;

create table delivery.project (
  id uuid primary key,
  org_id uuid not null,
  workspace_id uuid not null,
  public_id text not null unique,
  code text not null,
  name text not null,
  type text not null check (type in ('client', 'internal')),
  client_id uuid,
  status text not null check (
    status in ('tentative', 'confirmed', 'active', 'on_hold', 'completed', 'cancelled')
  ),
  status_reason text,
  probability int not null check (probability between 0 and 100),
  billing_model text not null check (billing_model in
    ('fixed_fee', 'time_and_materials', 'retainer', 'dedicated_team', 'non_billable')),
  start_date date not null,
  end_date date not null,
  scheduling_timezone text not null,
  project_manager_id uuid not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  contracting_entity_id uuid not null,
  default_revision_allowance int check (default_revision_allowance >= 0),
  default_billable boolean not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, code),
  check (end_date >= start_date),
  -- I-PRJ-1: only work that is not won can be less than certain. Lost work keeps its number.
  constraint project_probability
    check (status in ('tentative', 'cancelled') or probability = 100),
  -- I-PRJ-2
  constraint project_client check (
    (type = 'client' and client_id is not null)
    or (type = 'internal' and client_id is null and billing_model = 'non_billable')
  ),
  foreign key (org_id, workspace_id) references tenancy.workspace (org_id, id),
  foreign key (org_id, client_id) references clients.client (org_id, id),
  foreign key (org_id, project_manager_id) references tenancy.person (org_id, id),
  foreign key (org_id, contracting_entity_id) references tenancy.legal_entity (org_id, id)
);
create index project_name on delivery.project (org_id, name, id);
create index project_client on delivery.project (org_id, client_id);
create index project_manager on delivery.project (org_id, project_manager_id);

-- The people whose permissions reach the project (DOM-009 §3), besides its manager.
create table delivery.project_member (
  org_id uuid not null,
  project_id uuid not null,
  person_id uuid not null,
  removed_at timestamptz, -- the application never deletes a row
  created_at timestamptz not null default now(),
  primary key (org_id, project_id, person_id),
  foreign key (org_id, project_id) references delivery.project (org_id, id),
  foreign key (org_id, person_id) references tenancy.person (org_id, id)
);
create index project_member_person on delivery.project_member (org_id, person_id)
  where removed_at is null;

alter table delivery.project enable row level security;
alter table delivery.project force row level security;
alter table delivery.project_member enable row level security;
alter table delivery.project_member force row level security;
create policy tenant on delivery.project
  using (org_id = (select kernel.current_org_id()));
create policy tenant on delivery.project_member
  using (org_id = (select kernel.current_org_id()));
grant select, insert, update on delivery.project, delivery.project_member to vps_app;

-- What other modules may join on (ARC-003 §3), with the rights and policies of who asks.
create view delivery.project_directory with (security_invoker = true) as
  select org_id, id, public_id, code, name, status, probability, billing_model,
    start_date, end_date, default_billable
  from delivery.project;
grant select on delivery.project_directory to vps_app;
