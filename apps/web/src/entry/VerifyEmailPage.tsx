import { auth } from "@vps/contracts";
import { useApi } from "@vps/api-client/react";
import { TextLink } from "@vps/ui";
import { useCallback, useState } from "react";
import { takeToken } from "../navigation";
import { OneTimeLink } from "./OneTimeLink";
import { ResendLink } from "./ResendLink";

export function VerifyEmailPage() {
  const { client } = useApi();
  const [token] = useState(takeToken);
  const verify = useCallback(
    (value: string) => client.auth(auth.verifyEmail, { token: value }),
    [client],
  );
  if (!token) return <ResendLink />;
  return (
    <OneTimeLink
      token={token}
      action={verify}
      pendingLabel="your confirmation"
      fallback={<ResendLink />}
    >
      <p role="status">Your email address is confirmed.</p>
      <p>
        <TextLink href="/sign-in">Sign in to continue</TextLink>
      </p>
    </OneTimeLink>
  );
}
