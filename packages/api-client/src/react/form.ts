import { useEffect, useRef, useState, type SubmitEvent } from "react";
import type { z } from "zod";
import { ApiError } from "../client";
import { fieldMessage } from "../messages";

type Problems = { fields: Record<string, string>; form: string | null };
const none: Problems = { fields: {}, form: null };

export type FormValues = Record<string, FormDataEntryValue | undefined>;

/**
 * A form over a schema of `@vps/contracts`: the same rules here and on the server (ADR-010).
 * The fields keep their own values; this reads them on submit, says what is wrong with each,
 * and moves the focus to the first one.
 */
export function useForm<Schema extends z.ZodType>(options: {
  schema: Schema;
  /** Turns the fields into the schema's input. By default they are the input. */
  read?: (values: FormValues) => unknown;
  submit: (values: z.output<Schema>) => Promise<unknown>;
}) {
  const [problems, setProblems] = useState(none);
  const [isPending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (Object.keys(problems.fields).length === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [problems]);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    // A dialog's form is a React child of the page, and its submit must stay its own.
    event.stopPropagation();
    if (isPending) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = options.schema.safeParse(options.read?.(values) ?? values);
    if (!parsed.success) {
      const { issues } = parsed.error;
      const whole = issues.find((issue) => issue.path.length === 0);
      setProblems({
        fields: Object.fromEntries(
          issues
            .filter((issue) => issue.path.length > 0)
            .map((issue) => [String(issue.path[0]), fieldMessage(issue)]),
        ),
        form: whole ? fieldMessage(whole) : null,
      });
      return;
    }
    setPending(true);
    try {
      await options.submit(parsed.data);
      setProblems(none);
    } catch (error) {
      setProblems({ fields: {}, form: messageOf(error) });
    } finally {
      setPending(false);
    }
  }

  return {
    formProps: {
      ref: formRef,
      onSubmit: (event: SubmitEvent<HTMLFormElement>) => void onSubmit(event),
      noValidate: true,
    },
    /** The props of the field with this name. */
    field: (name: string) => ({
      name,
      isInvalid: name in problems.fields,
      errorMessage: problems.fields[name],
    }),
    /** What the server refused, or a problem with no field of its own. */
    error: problems.form,
    isPending,
  };
}

/** One sentence for anything a request or the browser's passkey window can throw. */
export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException) {
    return error.name === "InvalidStateError"
      ? "This device already has a passkey for you."
      : "The passkey was not used. Try again when you are ready.";
  }
  return "Something went wrong. Try again.";
}
