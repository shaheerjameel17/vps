import type { TenancyViews } from "@vps/server-platform/tenancy";
import type { DeliveryViews } from "../../delivery/public";
import type { PeopleViews } from "../../people/public";
import type { DB } from "../db/types";

/** The module's own tables, and the views of others that its queries join. */
export type Tables = DB & TenancyViews & PeopleViews & DeliveryViews;
