-- How often somebody tried something lately (ARC-007 §2). No organization: signing in has none.
create table kernel.rate_limit (
  -- What is counted and a keyed hash of for whom: never an email address.
  key text primary key,
  count int not null,
  -- Fixed by the first attempt, so nobody is kept out for longer than one window.
  ends_at timestamptz not null
);
create index rate_limit_ends_at on kernel.rate_limit (ends_at);

alter table kernel.rate_limit enable row level security;
alter table kernel.rate_limit force row level security;
create policy counting on kernel.rate_limit to vps_app using (true);
grant select, insert, update on kernel.rate_limit to vps_app;
