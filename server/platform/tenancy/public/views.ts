import type { DB } from "../db/types";

/** The published views of this module, for set-based joins (ARC-003 §3). Read only. */
export type TenancyViews = {
  "tenancy.personDirectory": Pick<
    DB["tenancy.person"],
    | "orgId"
    | "id"
    | "publicId"
    | "fullName"
    | "workEmail"
    | "employmentType"
    | "userId"
    | "status"
    | "startDate"
    | "endDate"
  >;
};
