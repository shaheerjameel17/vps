import { tenancy, type Role } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { FormDialog } from "@vps/ui";
import { useState } from "react";
import type { Member } from "./labels";
import { RoleSelect } from "./RoleSelect";

export function ChangeRoleDialog({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  const [role, setRole] = useState<Role>(member.roles[0] ?? "member");
  const change = useCommand(tenancy.changeMemberRoles);
  const form = useForm({
    schema: tenancy.changeMemberRoles.input,
    read: ({ roles }) => ({
      personId: member.personId,
      roles: [roles],
      version: member.version ?? undefined,
    }),
    submit: async (input) => {
      await change(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title={`Change the role of ${member.fullName}`}
      actionLabel="Save role"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <RoleSelect field={form.field("roles")} selected={role} onChange={setRole} />
    </FormDialog>
  );
}
