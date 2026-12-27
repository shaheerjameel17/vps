// A role that may do what the application may, and that the policies do not apply to. It exists
// while one measurement runs, on this machine: a random name and password, and only in the
// databases of `databaseUrls`, which are always local. The application has no switch for this.
import { randomBytes } from "node:crypto";
import type { DatabaseUrls } from "../environment";
import { withClient } from "../db/admin";

export async function withoutPolicies(
  urls: DatabaseUrls,
  work: (url: string) => Promise<void>,
): Promise<void> {
  const name = `vps_perf_${randomBytes(6).toString("hex")}`;
  const password = randomBytes(18).toString("hex");
  const application = decodeURIComponent(new URL(urls.app).username);
  try {
    await withClient(urls.admin, (admin) =>
      admin.query(
        `create role ${name} login bypassrls password '${password}' in role "${application}"`,
      ),
    );
    const url = new URL(urls.app);
    url.username = name;
    url.password = password;
    await work(url.href);
  } finally {
    await withClient(urls.admin, (admin) => admin.query(`drop role if exists ${name}`));
  }
}
