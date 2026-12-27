import { clients, tenancy } from "@vps/contracts";
import { newId, type QueryResult } from "@vps/api-client";
import { useApiLookup, useCommand, useForm } from "@vps/api-client/react";
import { Combobox, FormDialog, TextField } from "@vps/ui";
import { useState } from "react";
import { CodeField } from "./CodeField";
import { currencies, timeZones } from "./text";

type Client = QueryResult<typeof clients.client>;

/** Adds a client, or changes one. */
export function ClientDialog({
  client,
  onCreated,
  onClose,
}: {
  client?: Client;
  onCreated?: (publicId: string) => void;
  onClose: () => void;
}) {
  const [clientId] = useState(() => client?.id ?? newId());
  const [name, setName] = useState(client?.name ?? "");
  const defaults = useApiLookup(tenancy.organization, client ? null : {}).data;
  const create = useCommand(clients.createClient);
  const update = useCommand(clients.updateClient);
  const form = useForm({
    schema: clients.createClient.input,
    read: ({ name, code, currency, timeZone }) => ({
      clientId,
      name,
      code,
      currency: currency || undefined,
      timeZone: timeZone || undefined,
    }),
    submit: async (input) => {
      if (client) {
        await update({ ...input, version: client.version });
        onClose();
        return;
      }
      const { publicId } = await create(input);
      onClose();
      onCreated?.(publicId);
    },
  });
  const currency = client?.currency ?? defaults?.reportingCurrency;
  const timeZone = client?.timeZone ?? defaults?.reportingTimezone;
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={client ? "Edit client" : "New client"}
      actionLabel={client ? "Save changes" : "Create client"}
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField
        {...form.field("name")}
        label="Name"
        value={name}
        onChange={setName}
        autoComplete="off"
      />
      <CodeField
        field={form.field("code")}
        name={name}
        {...(client ? { code: client.code } : {})}
      />
      <Combobox
        // The organization's own arrive after the dialog has opened.
        key={`currency ${currency}`}
        {...form.field("currency")}
        label="Currency"
        description="New projects for this client start with it."
        items={currencies}
        defaultSelectedKey={currency ?? null}
      />
      <Combobox
        key={`zone ${timeZone}`}
        {...form.field("timeZone")}
        label="Time zone"
        items={timeZones}
        defaultSelectedKey={timeZone ?? null}
      />
    </FormDialog>
  );
}
