-- What the daily clean-up may delete (PLT-169). These are all of its periods: the policies and
-- the statements both ask here. An unknown name gives null, and so matches no row.
create function kernel.clean_up_before(what text) returns timestamptz
  language sql stable parallel safe
  return now() - case what
    when 'idempotency_key' then interval '7 days'
    when 'finished_job' then interval '30 days'
    when 'network_limit' then interval '1 day'
    when 'expired' then interval '0'
  end;

create index idempotency_key_created_at on kernel.idempotency_key (created_at);
create policy cleaning on kernel.idempotency_key to vps_maintenance using (true);
-- Restrictive, because the policy "tenant" is for every role: whoever sets the organization by
-- hand would get its young rows through that one.
create policy only_old on kernel.idempotency_key as restrictive to vps_maintenance
  using (created_at < kernel.clean_up_before('idempotency_key'));
grant select (id, created_at), delete on kernel.idempotency_key to vps_maintenance;

create policy cleaning on kernel.rate_limit to vps_maintenance
  using (ends_at < kernel.clean_up_before('expired'));
grant select (key, ends_at), delete on kernel.rate_limit to vps_maintenance;
