import { auth } from "@vps/contracts";
import { useApi, useForm } from "@vps/api-client/react";
import { Button, InlineAlert, TextField, TextLink } from "@vps/ui";
import { useState } from "react";
import { pendingInvitation } from "../navigation";
import { ResendLink } from "./ResendLink";

export function SignUpPage() {
  const { client } = useApi();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({
    schema: auth.signUp.input,
    read: (values) => ({
      ...values,
      invitationToken: pendingInvitation.read() ?? undefined,
    }),
    submit: async (input) => {
      await client.auth(auth.signUp, input);
      setSentTo(input.email);
    },
  });
  if (sentTo) {
    return (
      <>
        {/* The same words whether or not the address has an account already. */}
        <p role="status">
          We have sent an email to {sentTo}. Open the link in it to confirm your address.
        </p>
        <ResendLink email={sentTo} />
      </>
    );
  }
  return (
    <>
      <form className="stack" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <TextField {...form.field("name")} label="Full name" autoComplete="name" />
        <TextField
          {...form.field("email")}
          label="Work email"
          type="email"
          autoComplete="email"
        />
        <TextField
          {...form.field("password")}
          label="Password"
          type="password"
          description={`At least ${auth.minPasswordLength} characters.`}
          autoComplete="new-password"
        />
        <Button variant="primary" type="submit" isPending={form.isPending}>
          Create account
        </Button>
      </form>
      <p className="quiet">
        Already have an account? <TextLink href="/sign-in">Sign in</TextLink>
      </p>
    </>
  );
}
