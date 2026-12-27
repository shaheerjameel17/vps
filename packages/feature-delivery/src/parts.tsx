import { daysText } from "@vps/api-client/format";
import type { useForm } from "@vps/api-client/react";
import { Button, Dialog, InlineAlert } from "@vps/ui";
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
  isDanger = false,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  form: Pick<Form, "formProps" | "error" | "isPending">;
  action: string;
  isDanger?: boolean;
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
            variant={isDanger ? "danger" : "primary"}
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

/** The next hundred rows of a list. */
export function More({
  hasMore,
  isLoadingMore,
  loadMore,
}: {
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div>
      <Button onPress={loadMore} isPending={isLoadingMore}>
        Show more
      </Button>
    </div>
  );
}

/** Work that a change left as it was, or ended: what it is and when. */
export function WorkList({
  items,
}: {
  items: readonly {
    id: string;
    label: string;
    startDate: string | null;
    endDate: string | null;
  }[];
}) {
  return (
    <ul className="rows">
      {items.map(({ id, label, startDate, endDate }) => (
        <li key={id} className="row">
          <span>{label}</span>
          <span className="quiet">
            {startDate && endDate ? daysText(startDate, endDate) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
