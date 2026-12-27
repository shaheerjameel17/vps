import { auth } from "@vps/contracts";
import {
  hasPasskeys,
  messageOf,
  signInWithPasskey,
  useApi,
  useForm,
} from "@vps/api-client/react";
import { getRouteApi } from "@tanstack/react-router";
import { Button, InlineAlert, TextField, TextLink } from "@vps/ui";
import { useState } from "react";
import { pendingInvitation, startOver } from "../navigation";

const route = getRouteApi("/entry/sign-in");

export function SignInPage() {
  const { next } = route.useSearch();
  const [needsCode, setNeedsCode] = useState(false);
  // An invitation that was opened before signing in comes first.
  const onSignedIn = () =>
    startOver(pendingInvitation.read() ? "/invitation" : (next ?? "/"));
  return needsCode ? (
    <SecondStep onSignedIn={onSignedIn} />
  ) : (
    <FirstStep onSignedIn={onSignedIn} onCodeNeeded={() => setNeedsCode(true)} />
  );
}

function FirstStep({
  onSignedIn,
  onCodeNeeded,
}: {
  onSignedIn: () => void;
  onCodeNeeded: () => void;
}) {
  const { client } = useApi();
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const form = useForm({
    schema: auth.signIn.input,
    submit: async (input) => {
      setPasskeyError(null);
      const { twoFactorRedirect } = await client.auth(auth.signIn, input);
      if (twoFactorRedirect) onCodeNeeded();
      else onSignedIn();
    },
  });
  async function enterWithPasskey(): Promise<void> {
    setPasskeyError(null);
    try {
      await signInWithPasskey(client);
      onSignedIn();
    } catch (error) {
      setPasskeyError(messageOf(error));
    }
  }
  const error = passkeyError ?? form.error;
  return (
    <>
      <form className="stack" {...form.formProps}>
        {error ? (
          <InlineAlert tone="danger" raisedBy="action" description={error} />
        ) : null}
        <TextField
          {...form.field("email")}
          label="Email"
          type="email"
          autoComplete="email"
        />
        <TextField
          {...form.field("password")}
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        <Button variant="primary" type="submit" isPending={form.isPending}>
          Sign in
        </Button>
        {hasPasskeys() ? (
          <Button onPress={() => void enterWithPasskey()}>Sign in with a passkey</Button>
        ) : null}
      </form>
      <p className="quiet">
        <TextLink href="/forgot-password">Forgot your password?</TextLink>
      </p>
      <p className="quiet">
        New to Vulto? <TextLink href="/sign-up">Create your account</TextLink>
      </p>
    </>
  );
}

function SecondStep({ onSignedIn }: { onSignedIn: () => void }) {
  const { client } = useApi();
  const [isBackup, setBackup] = useState(false);
  const endpoint = isBackup ? auth.verifyBackupCode : auth.verifyTotp;
  const form = useForm({
    schema: endpoint.input,
    submit: async (input) => {
      await client.auth(endpoint, input);
      onSignedIn();
    },
  });
  return (
    <form className="stack" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      <TextField
        key={String(isBackup)}
        {...form.field("code")}
        label={isBackup ? "Backup code" : "Code from your authenticator app"}
        autoComplete={isBackup ? "off" : "one-time-code"}
      />
      <Button variant="primary" type="submit" isPending={form.isPending}>
        Continue
      </Button>
      <Button variant="ghost" onPress={() => setBackup(!isBackup)}>
        {isBackup ? "Use a code from your app" : "Use a backup code"}
      </Button>
    </form>
  );
}
