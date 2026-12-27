-- What product modules may join on (ARC-003 §3). It reads with the rights and policies of
-- whoever asks. A query that shows a person still decides which fields the actor may see.
create view tenancy.person_directory with (security_invoker = true) as
  select org_id, id, public_id, full_name, work_email, employment_type, user_id, status,
    start_date, end_date
  from tenancy.person;
grant select on tenancy.person_directory to vps_app;
