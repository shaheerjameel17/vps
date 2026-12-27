import type { DB } from "../db/types";

/** The published views of this module, for set-based joins (ARC-003 §3). Read only. */
export type ClientsViews = {
  "clients.clientDirectory": Pick<
    DB["clients.client"],
    "orgId" | "id" | "publicId" | "name" | "code" | "status"
  >;
};
