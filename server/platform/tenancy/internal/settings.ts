import type { UnitOfWork } from "../../kernel/public";
import type { DB } from "../db/types";

/** The settings of the active organization that dates and new records depend on (DOM-002 §2). */
export async function organizationSettings(unitOfWork: UnitOfWork) {
  return unitOfWork
    .tables<DB>()
    .selectFrom("tenancy.organization as organization")
    .innerJoin("tenancy.workspace as workspace", "workspace.orgId", "organization.id")
    .innerJoin("tenancy.legalEntity as entity", (join) =>
      join
        .onRef("entity.orgId", "=", "organization.id")
        .on("entity.isDefault", "=", true),
    )
    .select([
      "organization.reportingTimezone",
      "organization.weekStart",
      "workspace.id as workspaceId",
      "workspace.schedulingTimezoneDefault",
      "entity.id as defaultEntityId",
      "entity.defaultCurrency as defaultEntityCurrency",
    ])
    .where("organization.id", "=", unitOfWork.organizationId)
    .executeTakeFirstOrThrow();
}
