import { auth } from "@vps/contracts";
import {
  addPasskey,
  hasPasskeys,
  useApi,
  useAuthAction,
  useAuthQuery,
  useForm,
} from "@vps/api-client/react";
import { Button, ConfirmDialog, Dialog, InlineAlert, TextField } from "@vps/ui";
import { useId, useState } from "react";
import { dayText } from "./dayText";
import { Section } from "./Section";

export function Passkeys() {
  const passkeys = useAuthQuery(auth.listPasskeys);
  const remove = useAuthAction(auth.deletePasskey);
  const [isAdding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  return (
    <Section
      title="Passkeys"
      description="Sign in with your fingerprint, your face or the code of your device."
    >
      {passkeys.length > 0 ? (
        <ul className="rows" aria-label="Passkeys">
          {passkeys.map((passkey) => {
            const name = passkey.name ?? "Passkey";
            return (
              <li key={passkey.id} className="row">
                <span id={`passkey-${passkey.id}`}>{name}</span>
                <span className="quiet">Added {dayText(passkey.createdAt)}</span>
                <Button
                  size="sm"
                  aria-describedby={`passkey-${passkey.id}`}
                  onPress={() => setRemoving({ id: passkey.id, name })}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {hasPasskeys() ? (
        <div>
          <Button onPress={() => setAdding(true)}>Add a passkey</Button>
        </div>
      ) : null}
      {isAdding ? <AddDialog onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <ConfirmDialog
          isOpen
          onOpenChange={() => setRemoving(null)}
          title={`Remove ${removing.name}?`}
          description="You can no longer sign in here with this passkey."
          actionLabel="Remove passkey"
          onAction={() => remove({ id: removing.id })}
        />
      ) : null}
    </Section>
  );
}

const nameOnly = auth.registerPasskey.input.pick({ name: true });

function AddDialog({ onClose }: { onClose: () => void }) {
  const api = useApi();
  const formId = useId();
  const form = useForm({
    schema: nameOnly,
    submit: async ({ name }) => {
      await addPasskey(api.client, name);
      await api.refreshSignIn();
      onClose();
    },
  });
  return (
    <Dialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title="Add a passkey"
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            Continue
          </Button>
        </>
      }
    >
      <form id={formId} className="stack" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <TextField
          {...form.field("name")}
          label="Name"
          description="So that you recognise it later, such as “Work laptop”."
          autoComplete="off"
        />
      </form>
    </Dialog>
  );
}
