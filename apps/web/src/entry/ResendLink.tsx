import { auth } from "@vps/contracts";
import { useApi, useForm } from "@vps/api-client/react";
import { Button, InlineAlert, TextField } from "@vps/ui";
import { useState } from "react";

/** Sends the confirmation link again, to a known address or to one the person fills in. */
export function ResendLink({ email }: { email?: string }) {
  const { client } = useApi();
  const [isSent, setSent] = useState(false);
  const form = useForm({
    schema: auth.sendVerificationEmail.input,
    read: (values) => ({ email: email ?? values.email }),
    submit: async (input) => {
      await client.auth(auth.sendVerificationEmail, input);
      setSent(true);
    },
  });
  return (
    <form className="stack" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      {email ? null : (
        <TextField
          {...form.field("email")}
          label="Email"
          type="email"
          autoComplete="email"
        />
      )}
      <Button type="submit" isPending={form.isPending}>
        Send the link again
      </Button>
      <p role="status" className="quiet">
        {isSent ? "If this address needs it, a new link is on its way." : ""}
      </p>
    </form>
  );
}
