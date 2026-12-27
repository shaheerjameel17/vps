-- Organizations, people and who may get in (DOM-002).
create schema tenancy;
grant usage on schema tenancy to vps_app;

create table tenancy.organization (
  id uuid primary key,
  name text not null,
  slug text not null unique,
  reporting_timezone text not null,
  week_start text not null default 'monday' check (
    week_start in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
  ),
  reporting_currency text not null check (reporting_currency ~ '^[A-Z]{3}$'),
  data_region text not null default 'primary',
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now()
);

create table tenancy.workspace (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  application text not null default 'vps' check (application = 'vps'),
  name text not null,
  scheduling_timezone_default text not null,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, application) -- I-ID-7
);

create table tenancy.person (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  public_id text not null unique,
  full_name text not null,
  work_email text check (work_email = lower(work_email)),
  employment_type text not null check (employment_type in ('employee', 'contractor')),
  user_id uuid references identity."user" (id),
  status text not null default 'active' check (status in ('active', 'inactive')),
  start_date date,
  end_date date check (end_date >= start_date),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, id, user_id),
  unique (org_id, user_id), -- I-ID-3
  unique (org_id, work_email)
);
create index person_name on tenancy.person (org_id, full_name, id);

create table tenancy.org_membership (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  person_id uuid not null,
  user_id uuid not null,
  roles text[] not null check (
    cardinality(roles) > 0 and roles <@ array[
      'owner', 'admin', 'finance', 'resource_manager', 'project_manager', 'team_lead', 'member'
    ]
  ),
  -- "invited" (DOM-002 §2) is an open invitation: there is no User to point at yet.
  status text not null default 'active' check (status in ('active', 'suspended', 'removed')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, person_id),
  unique (org_id, user_id),
  -- The membership and its person always belong to the same login.
  foreign key (org_id, person_id, user_id) references tenancy.person (org_id, id, user_id)
);
create index org_membership_user on tenancy.org_membership (user_id);

create table tenancy.workspace_membership (
  org_id uuid not null,
  workspace_id uuid not null,
  org_membership_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (org_id, workspace_id, org_membership_id),
  foreign key (org_id, workspace_id) references tenancy.workspace (org_id, id),
  foreign key (org_id, org_membership_id) references tenancy.org_membership (org_id, id)
);

create table tenancy.invitation (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  person_id uuid not null,
  email text not null check (email = lower(email)),
  roles text[] not null check (cardinality(roles) > 0),
  -- Set when the email is sent. The token itself is only in that email.
  token_hash text unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, person_id) references tenancy.person (org_id, id)
);
create unique index invitation_open on tenancy.invitation (org_id, person_id)
  where accepted_at is null and withdrawn_at is null;

create table tenancy.legal_entity (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  public_id text not null unique,
  display_name text not null,
  legal_name text not null,
  jurisdiction text,
  registration_number text,
  tax_id text,
  default_currency text not null check (default_currency ~ '^[A-Z]{3}$'),
  address text,
  is_default boolean not null default false,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  check (status = 'active' or not is_default)
);
create unique index legal_entity_default on tenancy.legal_entity (org_id) where is_default; -- I-ID-8

alter table tenancy.organization enable row level security;
alter table tenancy.organization force row level security;
alter table tenancy.workspace enable row level security;
alter table tenancy.workspace force row level security;
alter table tenancy.person enable row level security;
alter table tenancy.person force row level security;
alter table tenancy.org_membership enable row level security;
alter table tenancy.org_membership force row level security;
alter table tenancy.workspace_membership enable row level security;
alter table tenancy.workspace_membership force row level security;
alter table tenancy.invitation enable row level security;
alter table tenancy.invitation force row level security;
alter table tenancy.legal_entity enable row level security;
alter table tenancy.legal_entity force row level security;

create policy tenant on tenancy.organization using (id = (select kernel.current_org_id()));
create policy tenant on tenancy.workspace using (org_id = (select kernel.current_org_id()));
create policy tenant on tenancy.person using (org_id = (select kernel.current_org_id()));
create policy tenant on tenancy.org_membership
  using (org_id = (select kernel.current_org_id()));
create policy tenant on tenancy.workspace_membership
  using (org_id = (select kernel.current_org_id()));
create policy tenant on tenancy.invitation using (org_id = (select kernel.current_org_id()));
create policy tenant on tenancy.legal_entity using (org_id = (select kernel.current_org_id()));

-- Before an organization is known, a person may read their own memberships, the organizations
-- of the active ones, and the one invitation whose link they hold. Nothing else, and only read.
create policy own_memberships on tenancy.org_membership for select
  using (
    (select kernel.current_org_id()) is null
    and user_id = (select kernel.current_user_id())
  );
create policy own_organizations on tenancy.organization for select
  using (
    (select kernel.current_org_id()) is null
    and exists (
      select 1 from tenancy.org_membership m
      where m.org_id = organization.id and m.status = 'active'
        and m.user_id = (select kernel.current_user_id())
    )
  );
create policy held_invitation on tenancy.invitation for select
  using (
    (select kernel.current_org_id()) is null
    and token_hash = (select nullif(current_setting('app.invitation_token_hash', true), ''))
  );

-- No delete anywhere (I-ID-6).
grant select, insert, update on
  tenancy.organization, tenancy.workspace, tenancy.person, tenancy.org_membership,
  tenancy.workspace_membership, tenancy.invitation, tenancy.legal_entity to vps_app;
