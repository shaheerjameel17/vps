import { tenancy, type Role } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { Button, Dialog, InlineAlert, TextField } from "@vps/ui";
import { useId, useState } from "react";
import { RoleSelect } from "./RoleSelect";

export function InviteDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const [role, setRole] = useState<Role>("member");
  const invite = useCommand(tenancy.inviteMember);
  const form = useForm({
    schema: tenancy.inviteMember.input,
    read: ({ roles, ...values }) => ({ ...values, roles: [roles] }),
    submit: async (input) => {
      await invite(input);
      onClose();
    },
  });
  return (
    <Dialog
      isOpen
      onOpenChange={onClose}
      title="Invite a member"
      description="They get an email with a link that works for 7 days."
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            Send invitation
          </Button>
        </>
      }
    >
      <form id={formId} className="admin-form" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <TextField {...form.field("fullName")} label="Full name" autoComplete="off" />
        <TextField
          {...form.field("email")}
          label="Work email"
          type="email"
          autoComplete="off"
        />
        <RoleSelect field={form.field("roles")} selected={role} onChange={setRole} />
      </form>
    </Dialog>
  );
}
