import { auth } from "@vps/contracts";
import { useApi, useAuthAction, useForm } from "@vps/api-client/react";
import { Button, Dialog, InlineAlert, TextField } from "@vps/ui";
import { lazy, Suspense, useId, useState } from "react";
import { Section } from "./Section";

/** Only this step needs it. When it does not load, the key below is enough. */
const QrCode = lazy(() => import("./QrCode").catch(() => ({ default: () => null })));

type Step = "enable" | "disable" | null;

export function TwoFactor({ isOn }: { isOn: boolean }) {
  const [step, setStep] = useState<Step>(null);
  const close = () => setStep(null);
  return (
    <Section
      title="Two-factor sign-in"
      description={
        isOn
          ? "On. Signing in with your password also needs a code from your authenticator app."
          : "Off. Turn it on to also need a code from an authenticator app."
      }
    >
      <div>
        <Button onPress={() => setStep(isOn ? "disable" : "enable")}>
          {isOn ? "Turn off two-factor" : "Turn on two-factor"}
        </Button>
      </div>
      {step === "enable" ? <EnableDialog onClose={close} /> : null}
      {step === "disable" ? <DisableDialog onClose={close} /> : null}
    </Section>
  );
}

function EnableDialog({ onClose }: { onClose: () => void }) {
  const { client } = useApi();
  const formId = useId();
  const [setup, setSetup] = useState<{ address: string; backupCodes: string[] } | null>(
    null,
  );
  const confirm = useAuthAction(auth.verifyTotp);
  const passwordForm = useForm({
    schema: auth.enableTwoFactor.input,
    submit: async (input) => {
      const { totpURI, backupCodes } = await client.auth(auth.enableTwoFactor, input);
      setSetup({ address: totpURI, backupCodes });
    },
  });
  const codeForm = useForm({
    schema: auth.verifyTotp.input,
    submit: async (input) => {
      await confirm(input);
      onClose();
    },
  });
  const form = setup ? codeForm : passwordForm;
  return (
    <Dialog
      isOpen
      onOpenChange={onClose}
      title="Turn on two-factor sign-in"
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            isPending={form.isPending}
          >
            {setup ? "Turn on" : "Continue"}
          </Button>
        </>
      }
    >
      <form id={formId} className="stack" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        {setup ? (
          <>
            <p>Scan this code with your authenticator app.</p>
            <div className="qr-code">
              <Suspense>
                <QrCode
                  text={setup.address}
                  label="QR code for your authenticator app. The key below does the same."
                />
              </Suspense>
            </div>
            <p>Or type this key into the app:</p>
            <p>
              <code className="secret">
                {new URL(setup.address).searchParams.get("secret")}
              </code>
            </p>
            <p>
              Keep these backup codes somewhere safe. Each works once, when you do not
              have your phone.
            </p>
            <ul className="secret-list" aria-label="Backup codes">
              {setup.backupCodes.map((code) => (
                <li key={code}>
                  <code className="secret">{code}</code>
                </li>
              ))}
            </ul>
            <TextField
              key="code"
              {...form.field("code")}
              label="Code from your app"
              autoComplete="one-time-code"
            />
          </>
        ) : (
          <TextField
            key="password"
            {...form.field("password")}
            label="Your password"
            type="password"
            autoComplete="current-password"
          />
        )}
      </form>
    </Dialog>
  );
}

function DisableDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const disable = useAuthAction(auth.disableTwoFactor);
  const form = useForm({
    schema: auth.disableTwoFactor.input,
    submit: async (input) => {
      await disable(input);
      onClose();
    },
  });
  return (
    <Dialog
      isOpen
      size="sm"
      onOpenChange={onClose}
      title="Turn off two-factor sign-in?"
      description="Your password alone will then be enough to sign in."
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button variant="danger" type="submit" form={formId} isPending={form.isPending}>
            Turn off
          </Button>
        </>
      }
    >
      <form id={formId} className="stack" {...form.formProps}>
        {form.error ? (
          <InlineAlert tone="danger" raisedBy="action" description={form.error} />
        ) : null}
        <TextField
          {...form.field("password")}
          label="Your password"
          type="password"
          autoComplete="current-password"
        />
      </form>
    </Dialog>
  );
}
