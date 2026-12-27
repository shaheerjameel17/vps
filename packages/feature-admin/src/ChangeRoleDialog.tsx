import { tenancy, type Role } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { Button, Dialog, InlineAlert } from "@vps/ui";
import { useId, useState } from "react";
import type { Member } from "./labels";
import { RoleSelect } from "./RoleSelect";

export function ChangeRoleDialog({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  const formId = useId();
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
    <Dialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title={`Change the role of ${member.fullName}`}
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            Save role
          </Button>
        </>
      }
    >
      <form id={formId} className="admin-form" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <RoleSelect field={form.field("roles")} selected={role} onChange={setRole} />
      </form>
    </Dialog>
  );
}
