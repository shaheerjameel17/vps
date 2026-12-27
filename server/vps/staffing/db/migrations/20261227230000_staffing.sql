-- Who is needed and who is booked (DOM-007 §3 and §4).
create schema staffing;
grant usage on schema staffing to vps_app;

-- The organization's choice of DOM-007 §7. Without a row the default holds.
create table staffing.settings (
  org_id uuid primary key references tenancy.organization (id),
  overallocation_policy text not null default 'require_acknowledgement'
    check (overallocation_policy in ('require_acknowledgement', 'block', 'warn'))
);

create table staffing.staffing_demand (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  role_id uuid not null,
  start_date date not null,
  end_date date not null,
  mode text not null,
  value int not null,
  priority text not null default 'none'
    check (priority in ('none', 'low', 'medium', 'high', 'urgent')),
  notes text not null default '',
  status text not null default 'open' check (status in ('open', 'cancelled')),
  source text not null default 'manual'
    check (source in ('manual', 'estimates', 'change_order', 'template')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, project_id, id),
  check (end_date >= start_date),
  constraint staffing_demand_effort check (case mode
    when 'percent' then value between 100 and 10000
    when 'minutes_per_day' then value between 1 and 1440
    when 'total_minutes' then value >= 1
    else false end),
  foreign key (org_id, project_id) references delivery.project (org_id, id),
  foreign key (org_id, role_id) references people.role (org_id, id)
);
create index staffing_demand_project on staffing.staffing_demand (org_id, project_id);
create index staffing_demand_dates on staffing.staffing_demand
  using gist (org_id, daterange(start_date, end_date, '[]')) where status = 'open';

create table staffing.allocation (
  id uuid primary key,
  org_id uuid not null,
  -- The person's resource profile, which every command about it locks first (I-STF-1).
  resource_id uuid not null,
  project_id uuid not null,
  demand_id uuid,
  role_id uuid,
  start_date date not null,
  end_date date not null,
  mode text not null,
  value int not null,
  is_billable boolean not null,
  -- {by, at, reason, conflictingDates}: why more work than time was all right.
  overallocation_ack jsonb,
  removed_at timestamptz, -- the application never deletes a row
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  check (end_date >= start_date), -- I-STF-2
  constraint allocation_effort check (case mode
    when 'percent' then value between 100 and 10000
    when 'minutes_per_day' then value between 1 and 1440
    when 'total_minutes' then value >= 1
    else false end),
  foreign key (org_id, resource_id) references people.resource_profile (org_id, id),
  foreign key (org_id, project_id) references delivery.project (org_id, id),
  foreign key (org_id, role_id) references people.role (org_id, id),
  -- I-STF-3: the need belongs to the same project.
  constraint allocation_demand foreign key (org_id, project_id, demand_id)
    references staffing.staffing_demand (org_id, project_id, id)
);
create index allocation_dates on staffing.allocation
  using gist (org_id, resource_id, daterange(start_date, end_date, '[]'))
  where removed_at is null;
create index allocation_project on staffing.allocation (org_id, project_id)
  where removed_at is null;

alter table staffing.settings enable row level security;
alter table staffing.settings force row level security;
alter table staffing.staffing_demand enable row level security;
alter table staffing.staffing_demand force row level security;
alter table staffing.allocation enable row level security;
alter table staffing.allocation force row level security;
create policy tenant on staffing.settings
  using (org_id = (select kernel.current_org_id()));
create policy tenant on staffing.staffing_demand
  using (org_id = (select kernel.current_org_id()));
create policy tenant on staffing.allocation
  using (org_id = (select kernel.current_org_id()));
grant select on staffing.settings to vps_app;
grant select, insert, update on staffing.staffing_demand, staffing.allocation to vps_app;
