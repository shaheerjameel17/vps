import { tenancy, type Role } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { FormDialog, TextField } from "@vps/ui";
import { useState } from "react";
import { RoleSelect } from "./RoleSelect";

export function InviteDialog({ onClose }: { onClose: () => void }) {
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
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="Invite a member"
      description="They get an email with a link that works for 7 days."
      actionLabel="Send invitation"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField {...form.field("fullName")} label="Full name" autoComplete="off" />
      <TextField
        {...form.field("email")}
        label="Work email"
        type="email"
        autoComplete="off"
      />
      <RoleSelect field={form.field("roles")} selected={role} onChange={setRole} />
    </FormDialog>
  );
}
