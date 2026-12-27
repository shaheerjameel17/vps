import type { useForm } from "@vps/api-client/react";
import {
  Button,
  ChevronLeft,
  ChevronRight,
  Dialog,
  IconButton,
  InlineAlert,
} from "@vps/ui";
import { useId, type ReactNode } from "react";

/** A page's title, one line about it, and its main action. */
export function PageTop({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-top">
      <div>
        <h1 className="admin-title">{title}</h1>
        {description ? <p className="admin-text">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}

type Form = ReturnType<typeof useForm>;

/** A dialog that is one form: the fields, what is wrong, Cancel and one action. */
export function FormDialog({
  title,
  description,
  form,
  action,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  form: Pick<Form, "formProps" | "error" | "isPending">;
  action: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const formId = useId();
  return (
    <Dialog
      isOpen
      onOpenChange={onClose}
      title={title}
      {...(description ? { description } : {})}
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            {action}
          </Button>
        </>
      }
    >
      <form id={formId} className="admin-form" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        {children}
      </form>
    </Dialog>
  );
}

/** Twelve weeks back, twelve weeks on, and which ones are shown. */
export function WeeksNavigation({
  text,
  onMove,
}: {
  text: string;
  onMove: (step: -1 | 1) => void;
}) {
  return (
    <div className="bar__end">
      <IconButton
        icon={ChevronLeft}
        label="Previous 12 weeks"
        variant="secondary"
        size="sm"
        onPress={() => onMove(-1)}
      />
      <span aria-live="polite">{text}</span>
      <IconButton
        icon={ChevronRight}
        label="Next 12 weeks"
        variant="secondary"
        size="sm"
        onPress={() => onMove(1)}
      />
    </div>
  );
}
