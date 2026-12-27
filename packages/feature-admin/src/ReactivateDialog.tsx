import { tenancy } from "@vps/contracts";
import { useCommand, useForm } from "@vps/api-client/react";
import { Button, Dialog, InlineAlert } from "@vps/ui";
import { useId } from "react";
import { rolesText, type Member } from "./labels";

/** Not a `ConfirmDialog`: that one is for actions that take something away. */
export function ReactivateDialog({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  const formId = useId();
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
    <Dialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title={`Reactivate ${member.fullName}?`}
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            Reactivate member
          </Button>
        </>
      }
    >
      <form id={formId} className="admin-form" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <p>{`They can use this organization again at once, as ${rolesText(member.roles)}.`}</p>
      </form>
    </Dialog>
  );
}
