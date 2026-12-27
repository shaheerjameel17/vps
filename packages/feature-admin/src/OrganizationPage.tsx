import { tenancy } from "@vps/contracts";
import {
  useActiveMembership,
  useApiQuery,
  useCommand,
  useForm,
} from "@vps/api-client/react";
import { Button, InlineAlert, PropertyList, PropertyRow } from "@vps/ui";
import { useState } from "react";
import { OrganizationFields } from "./OrganizationFields";
import { PageTop } from "./PageTop";

/** Settings, Organization (PRD-008 §3). */
export function OrganizationPage() {
  const organization = useApiQuery(tenancy.organization, {});
  const { capabilities } = useActiveMembership();
  const mayEdit = capabilities.includes("tenancy.members.manage");
  return (
    <div className="admin-page">
      <PageTop
        title="Organization"
        description="The name of your organization, and the settings its reports use."
      />
      {mayEdit ? (
        <OrganizationForm organization={organization} />
      ) : (
        <PropertyList aria-label="Organization">
          <PropertyRow label="Name" value={organization.name} />
          <PropertyRow label="Time zone" value={organization.reportingTimezone} />
          <PropertyRow label="Currency" value={organization.reportingCurrency} />
          <PropertyRow
            label="Week starts on"
            value={
              organization.weekStart.slice(0, 1).toUpperCase() +
              organization.weekStart.slice(1)
            }
          />
        </PropertyList>
      )}
    </div>
  );
}

function OrganizationForm({
  organization,
}: {
  organization: Parameters<typeof OrganizationFields>[0]["values"];
}) {
  const [isSaved, setSaved] = useState(false);
  const update = useCommand(tenancy.updateOrganization);
  const form = useForm({
    schema: tenancy.updateOrganization.input,
    submit: async (input) => {
      setSaved(false);
      await update(input);
      setSaved(true);
    },
  });
  return (
    <form className="admin-form admin-form--page" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      <OrganizationFields form={form} values={organization} />
      <div className="admin-actions">
        <Button variant="primary" type="submit" isPending={form.isPending}>
          Save changes
        </Button>
        <span role="status" className="admin-text">
          {isSaved && !form.isPending && !form.error ? "Saved" : ""}
        </span>
      </div>
    </form>
  );
}
