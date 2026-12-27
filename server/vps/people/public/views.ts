import type { DB } from "../db/types";

/** The published views of this module, for set-based joins (ARC-003 §3). Read only. */
export type PeopleViews = {
  "people.roleDirectory": Pick<DB["people.role"], "orgId" | "id" | "name">;
  "people.resourceDirectory": Pick<
    DB["people.resourceProfile"],
    "orgId" | "id" | "primaryRoleId"
  >;
};
