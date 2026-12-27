-- Expired sign-in rows go once a day (PLT-169). The application works with all rows, as before;
-- the maintenance role reaches the expired ones only, and never reads a token.
grant usage on schema identity to vps_maintenance;

alter table identity.auth_session enable row level security;
create policy application on identity.auth_session to vps_app using (true);
create policy cleaning on identity.auth_session to vps_maintenance
  using (expires_at < kernel.clean_up_before('expired'));
grant select (id, expires_at), delete on identity.auth_session to vps_maintenance;
create index auth_session_expires_at on identity.auth_session (expires_at);

alter table identity.auth_verification enable row level security;
create policy application on identity.auth_verification to vps_app using (true);
create policy cleaning on identity.auth_verification to vps_maintenance
  using (expires_at < kernel.clean_up_before('expired'));
grant select (id, expires_at), delete on identity.auth_verification to vps_maintenance;
create index auth_verification_expires_at on identity.auth_verification (expires_at);

-- Better Auth writes milliseconds here, and none of its windows is longer than a minute.
alter table identity.auth_rate_limit enable row level security;
create policy application on identity.auth_rate_limit to vps_app using (true);
create policy cleaning on identity.auth_rate_limit to vps_maintenance
  using (to_timestamp(last_request / 1000.0) < kernel.clean_up_before('network_limit'));
grant select (id, last_request), delete on identity.auth_rate_limit to vps_maintenance;
