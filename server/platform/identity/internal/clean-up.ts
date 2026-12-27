import { sql } from "kysely";
import type { OldRows } from "../../kernel/public";

/** Sessions and links that have expired, and Better Auth's counters per network address. */
export const oldIdentityRows: readonly OldRows[] = [
  {
    name: "identity.auth_session",
    deleteSome: (limit) => sql`
      delete from identity.auth_session where id in (
        select id from identity.auth_session
        where expires_at < kernel.clean_up_before('expired')
        order by expires_at limit ${limit})`,
  },
  {
    name: "identity.auth_verification",
    deleteSome: (limit) => sql`
      delete from identity.auth_verification where id in (
        select id from identity.auth_verification
        where expires_at < kernel.clean_up_before('expired')
        order by expires_at limit ${limit})`,
  },
  {
    name: "identity.auth_rate_limit",
    deleteSome: (limit) => sql`
      with old as (
        select id from identity.auth_rate_limit
        where to_timestamp(last_request / 1000.0) < kernel.clean_up_before('network_limit')
        limit ${limit})
      delete from identity.auth_rate_limit using old
      where auth_rate_limit.id = old.id
        and to_timestamp(last_request / 1000.0) < kernel.clean_up_before('network_limit')`,
  },
];
