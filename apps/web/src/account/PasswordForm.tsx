import { auth } from "@vps/contracts";
import { useAuthAction, useForm } from "@vps/api-client/react";
import { Button, InlineAlert, TextField } from "@vps/ui";
import { useState } from "react";
import { Section } from "./Section";

export function PasswordForm() {
  const [version, setVersion] = useState(0);
  return (
    <Section
      title="Password"
      description="Changing it signs you out everywhere except here."
    >
      {/* A new form after each change, so no password stays in a field. */}
      <Fields key={version} onChanged={() => setVersion(version + 1)} />
      <p role="status" className="quiet">
        {version > 0 ? "Your password is changed." : ""}
      </p>
    </Section>
  );
}

function Fields({ onChanged }: { onChanged: () => void }) {
  const change = useAuthAction(auth.changePassword);
  const form = useForm({
    schema: auth.changePassword.input,
    submit: async (input) => {
      await change(input);
      onChanged();
    },
  });
  return (
    <form className="stack stack--narrow" {...form.formProps}>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
      <TextField
        {...form.field("currentPassword")}
        label="Current password"
        type="password"
        autoComplete="current-password"
      />
      <TextField
        {...form.field("newPassword")}
        label="New password"
        type="password"
        description={`At least ${auth.minPasswordLength} characters.`}
        autoComplete="new-password"
      />
      <div>
        <Button type="submit" isPending={form.isPending}>
          Change password
        </Button>
      </div>
    </form>
  );
}
