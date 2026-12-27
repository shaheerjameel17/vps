import { auth } from "@vps/contracts";
import { useApi, useForm } from "@vps/api-client/react";
import { Button, InlineAlert, TextField, TextLink } from "@vps/ui";
import { useState } from "react";
import { takeToken } from "../navigation";

export function ForgotPasswordPage() {
  const { client } = useApi();
  const [isSent, setSent] = useState(false);
  const form = useForm({
    schema: auth.requestPasswordReset.input,
    submit: async (input) => {
      await client.auth(auth.requestPasswordReset, input);
      setSent(true);
    },
  });
  if (isSent) {
    return (
      <p role="status">
        If this address has an account, an email with a link is on its way. The link works
        for 30 minutes.
      </p>
    );
  }
  return (
    <>
      <form className="stack" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <TextField
          {...form.field("email")}
          label="Email"
          type="email"
          autoComplete="email"
        />
        <Button variant="primary" type="submit" isPending={form.isPending}>
          Send me a link
        </Button>
      </form>
      <p className="quiet">
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </p>
    </>
  );
}

export function ResetPasswordPage() {
  const { client } = useApi();
  const [token] = useState(takeToken);
  const [isDone, setDone] = useState(false);
  const form = useForm({
    schema: auth.resetPassword.input,
    read: (values) => ({ ...values, token: token ?? "" }),
    submit: async (input) => {
      await client.auth(auth.resetPassword, input);
      setDone(true);
    },
  });
  if (!token) {
    return (
      <p>
        This page needs the link from your email.{" "}
        <TextLink href="/forgot-password">Ask for a new link</TextLink>
      </p>
    );
  }
  if (isDone) {
    return (
      <>
        <p role="status">Your password is changed, and you are signed out everywhere.</p>
        <p>
          <TextLink href="/sign-in">Sign in with the new password</TextLink>
        </p>
      </>
    );
  }
  return (
    <form className="stack" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      <TextField
        {...form.field("newPassword")}
        label="New password"
        type="password"
        description={`At least ${auth.minPasswordLength} characters.`}
        autoComplete="new-password"
      />
      <Button variant="primary" type="submit" isPending={form.isPending}>
        Save password
      </Button>
    </form>
  );
}
