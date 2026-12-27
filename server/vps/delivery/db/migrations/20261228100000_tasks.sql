-- The work on a project (DOM-004 §3).

-- The last number given to a task. Numbers are never used twice.
alter table delivery.project add column last_task_number int not null default 0;

create table delivery.task (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  public_id text not null unique,
  number int not null check (number > 0),
  title text not null,
  description text not null default '',
  status text not null check (
    status in ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled')
  ),
  priority text not null default 'none'
    check (priority in ('none', 'low', 'medium', 'high', 'urgent')),
  assignee_id uuid,
  created_by uuid not null,
  start_date date,
  due_date date,
  estimate_minutes int check (estimate_minutes >= 0),
  deleted_at timestamptz,
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, project_id, number),
  check (due_date >= start_date),
  foreign key (org_id, project_id) references delivery.project (org_id, id),
  foreign key (org_id, assignee_id) references tenancy.person (org_id, id),
  foreign key (org_id, created_by) references tenancy.person (org_id, id)
);
-- ARC-004 §5
create index task_status on delivery.task (org_id, project_id, status)
  where deleted_at is null;
create index task_assignee on delivery.task (org_id, assignee_id, due_date)
  where deleted_at is null;

alter table delivery.task enable row level security;
alter table delivery.task force row level security;
create policy tenant on delivery.task using (org_id = (select kernel.current_org_id()));
grant select, insert, update on delivery.task to vps_app;

-- The tasks that are not deleted, with something to sort by where the value itself has no
-- order or can be missing.
create view delivery.task_list with (security_invoker = true) as
  select task.*,
    coalesce(due_date, 'infinity') as due_order,
    array_position(array['backlog', 'todo', 'in_progress', 'in_review', 'done',
      'cancelled'], status) as status_order,
    array_position(array['urgent', 'high', 'medium', 'low', 'none'], priority)
      as priority_order
  from delivery.task
  where deleted_at is null;
grant select on delivery.task_list to vps_app;
