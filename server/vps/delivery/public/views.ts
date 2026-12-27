import type { DB } from "../db/types";

/** The published views of this module, for set-based joins (ARC-003 §3). Read only. */
export type DeliveryViews = {
  "delivery.projectDirectory": Pick<
    DB["delivery.project"],
    | "orgId"
    | "id"
    | "publicId"
    | "code"
    | "name"
    | "status"
    | "probability"
    | "billingModel"
    | "startDate"
    | "endDate"
    | "defaultBillable"
  >;
};
