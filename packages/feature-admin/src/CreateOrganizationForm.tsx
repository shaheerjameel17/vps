import { tenancy } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { Button, InlineAlert } from "@vps/ui";
import { useState } from "react";
import { OrganizationFields } from "./OrganizationFields";

/** Good guesses from this computer, which the person sees and can change. */
const guesses = {
  name: "",
  reportingTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  reportingCurrency: "USD",
  weekStart: "monday",
};

export function CreateOrganizationForm({
  newId,
  onCreated,
}: {
  /** Makes the id of the new organization (UUIDv7, ARC-002 §6). */
  newId: () => string;
  onCreated: () => void;
}) {
  const [organizationId] = useState(newId);
  const create = useCommand(tenancy.createOrganization);
  const form = useForm({
    schema: tenancy.createOrganization.input,
    read: (values) => ({ ...values, organizationId }),
    submit: async (input) => {
      await create(input);
      onCreated();
    },
  });
  return (
    <form className="admin-form" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      <OrganizationFields form={form} values={guesses} />
      <Button variant="primary" type="submit" isPending={form.isPending}>
        Create organization
      </Button>
    </form>
  );
}
