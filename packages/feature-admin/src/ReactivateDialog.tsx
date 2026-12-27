import { tenancy } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { FormDialog } from "@vps/ui";
import { rolesText, type Member } from "./labels";

/** Not a `ConfirmDialog`: that one is for actions that take something away. */
export function ReactivateDialog({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  const reactivate = useCommand(tenancy.reactivateMember);
  const form = useForm({
    schema: tenancy.reactivateMember.input,
    read: () => ({ personId: member.personId }),
    submit: async (input) => {
      await reactivate(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title={`Reactivate ${member.fullName}?`}
      actionLabel="Reactivate member"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <p>{`They get access back at once, as before: ${rolesText(member.roles)}.`}</p>
    </FormDialog>
  );
}
