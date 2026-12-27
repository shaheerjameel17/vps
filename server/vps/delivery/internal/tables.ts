import type { TenancyViews } from "@vps/server-platform/tenancy";
import type { ClientsViews } from "../../clients/public";
import type { DB } from "../db/types";

/** The module's own tables, and the views of others that its queries join. */
export type Tables = DB & TenancyViews & ClientsViews;
