// The person's own sign-in settings (DOM-002 §4): the same in every organization.
import { tenancy } from "@vps/contracts";
import { useApiQuery } from "@vps/api-client/react";
import { Passkeys } from "./Passkeys";
import { PasswordForm } from "./PasswordForm";
import { Sessions } from "./Sessions";
import { TwoFactor } from "./TwoFactor";

export function AccountPage() {
  const { user } = useApiQuery(tenancy.me, {});
  return (
    <div className="page">
      <header>
        <h1 className="page-title">Your account</h1>
        <p className="quiet">You sign in as {user.email}.</p>
      </header>
      <PasswordForm />
      <TwoFactor isOn={user.hasTwoFactor} />
      <Passkeys />
      <Sessions />
    </div>
  );
}
