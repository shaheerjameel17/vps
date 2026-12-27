// Form dialog (Linear ENG-006 §8, §14.3, §16, §19.5; PLT-176). A Dialog that is one form: what
// went wrong, the fields, Cancel and one action. Enter submits, as in any form.
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog, type DialogProps } from "./Dialog";
import { InlineAlert } from "./InlineAlert";

export interface FormDialogProps
  extends
    Omit<DialogProps, "children" | "footer">,
    Pick<ComponentPropsWithRef<"form">, "ref" | "noValidate"> {
  /** The fields. They keep what was typed for as long as the dialog is open. */
  children?: ReactNode;
  /** Hears the submit. Close the dialog with `isOpen` when the work is done. */
  onSubmit: NonNullable<ComponentPropsWithRef<"form">["onSubmit"]>;
  /** What is wrong with the form as a whole, such as why the server refused it. */
  errorMessage?: string | null;
  /** The submit button's label, which names the action: "Create project". */
  actionLabel: string;
  cancelLabel?: string;
  /** Shows the action as busy. A second submit does nothing meanwhile. */
  isPending?: boolean;
  /** Draws the action as a danger button, for a form that takes something away. */
  isDanger?: boolean;
}

/**
 * A dialog that is one form. The app keeps the state: it hears `onSubmit`, passes `isPending`
 * and `errorMessage` back, and closes the dialog. Escape, Cancel and the scrim close it without
 * a submit.
 */
export function FormDialog({
  ref,
  noValidate,
  children,
  onSubmit,
  errorMessage,
  actionLabel,
  cancelLabel = "Cancel",
  isPending = false,
  isDanger = false,
  ...dialog
}: FormDialogProps) {
  const formId = useId();
  return (
    <Dialog
      {...dialog}
      footer={(close) => (
        <>
          <Button onPress={close}>{cancelLabel}</Button>
          <Button
            variant={isDanger ? "danger" : "primary"}
            type="submit"
            form={formId}
            isPending={isPending}
          >
            {actionLabel}
          </Button>
        </>
      )}
    >
      <form
        ref={ref}
        id={formId}
        className="vps-form-dialog__form"
        noValidate={noValidate}
        onSubmit={(event) => {
          // React hands the event on to a form around the dialog, which must not submit too.
          event.stopPropagation();
          if (isPending) event.preventDefault();
          else onSubmit(event);
        }}
      >
        {errorMessage ? (
          <InlineAlert tone="danger" raisedBy="action" description={errorMessage} />
        ) : null}
        {children}
      </form>
    </Dialog>
  );
}
