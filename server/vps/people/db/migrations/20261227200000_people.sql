-- When people can work (DOM-006 §4).
create schema people;
grant usage on schema people to vps_app;

create table people.role (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  name text not null,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, name)
);

-- What makes a person schedulable, 0 or 1 per person, under the person's own id. Staffing
-- locks this row before it computes a person's load (DOM-010 §5).
create table people.resource_profile (
  id uuid primary key,
  org_id uuid not null,
  primary_role_id uuid,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, id) references tenancy.person (org_id, id),
  foreign key (org_id, primary_role_id) references people.role (org_id, id)
);
create index resource_profile_role on people.resource_profile (org_id, primary_role_id);

-- "effective_to" is the date the next one starts. The commands keep it, and the constraint
-- refuses two that hold on one date (I-CAL-1). It is checked after each statement, so that one
-- statement can move the borders of several.
create table people.working_pattern (
  id uuid primary key,
  org_id uuid not null,
  person_id uuid not null,
  effective_from date not null,
  effective_to date check (effective_to > effective_from),
  timezone text not null,
  minutes int[] not null check (
    cardinality(minutes) = 7 and 0 <= all (minutes) and 1440 >= all (minutes)
    and array_position(minutes, null) is null
  ),
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, person_id) references people.resource_profile (org_id, id),
  unique (org_id, person_id, effective_from),
  constraint working_pattern_overlap exclude using gist (
    org_id with =, person_id with =, daterange(effective_from, effective_to) with &&
  ) deferrable
);

create table people.holiday_calendar (
  id uuid primary key,
  org_id uuid not null references tenancy.organization (id),
  name text not null,
  kind text not null default 'holidays' check (kind in ('holidays', 'closures')),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, name)
);
create unique index holiday_calendar_closures on people.holiday_calendar (org_id)
  where kind = 'closures';

create table people.holiday (
  org_id uuid not null,
  calendar_id uuid not null,
  date date not null,
  name text not null,
  minutes_off int check (minutes_off between 1 and 1440), -- null: the whole day
  removed_at timestamptz, -- the application never deletes a row
  created_at timestamptz not null default now(),
  primary key (org_id, calendar_id, date),
  foreign key (org_id, calendar_id) references people.holiday_calendar (org_id, id)
);

create table people.calendar_assignment (
  org_id uuid not null,
  person_id uuid not null,
  calendar_id uuid not null,
  effective_from date not null,
  effective_to date check (effective_to > effective_from),
  created_at timestamptz not null default now(),
  primary key (org_id, person_id, effective_from),
  foreign key (org_id, person_id) references people.resource_profile (org_id, id),
  foreign key (org_id, calendar_id) references people.holiday_calendar (org_id, id),
  constraint calendar_assignment_overlap exclude using gist (
    org_id with =, person_id with =, daterange(effective_from, effective_to) with &&
  ) deferrable
);

create table people.time_off (
  id uuid primary key,
  org_id uuid not null,
  person_id uuid not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  minutes_per_day int check (minutes_per_day between 1 and 1440), -- null: the whole day
  status text not null default 'pending' check (status in ('pending', 'approved', 'cancelled')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, person_id) references people.resource_profile (org_id, id)
);
create index time_off_person on people.time_off (org_id, person_id, start_date);

alter table people.role enable row level security;
alter table people.role force row level security;
alter table people.resource_profile enable row level security;
alter table people.resource_profile force row level security;
alter table people.working_pattern enable row level security;
alter table people.working_pattern force row level security;
alter table people.holiday_calendar enable row level security;
alter table people.holiday_calendar force row level security;
alter table people.holiday enable row level security;
alter table people.holiday force row level security;
alter table people.calendar_assignment enable row level security;
alter table people.calendar_assignment force row level security;
alter table people.time_off enable row level security;
alter table people.time_off force row level security;

create policy tenant on people.role using (org_id = (select kernel.current_org_id()));
create policy tenant on people.resource_profile
  using (org_id = (select kernel.current_org_id()));
create policy tenant on people.working_pattern
  using (org_id = (select kernel.current_org_id()));
create policy tenant on people.holiday_calendar
  using (org_id = (select kernel.current_org_id()));
create policy tenant on people.holiday using (org_id = (select kernel.current_org_id()));
create policy tenant on people.calendar_assignment
  using (org_id = (select kernel.current_org_id()));
create policy tenant on people.time_off using (org_id = (select kernel.current_org_id()));

grant select, insert, update on
  people.role, people.resource_profile, people.working_pattern, people.holiday_calendar,
  people.holiday, people.calendar_assignment, people.time_off to vps_app;

-- What other modules may join on (ARC-003 §3), with the rights and policies of who asks.
create view people.role_directory with (security_invoker = true) as
  select org_id, id, name from people.role;
create view people.resource_directory with (security_invoker = true) as
  select org_id, id, primary_role_id from people.resource_profile;
grant select on people.role_directory, people.resource_directory to vps_app;
