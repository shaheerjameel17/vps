import { tenancy } from "@vps/contracts";
import { ApiError } from "@vps/api-client";
import { messageOf, useApi, useCommand } from "@vps/api-client/react";
import { useQuery } from "@tanstack/react-query";
import { Button, InlineAlert, TextLink } from "@vps/ui";
import { useState } from "react";
import { Loading } from "../Loading";
import { signOut } from "../signOut";
import { pendingInvitation, startOver, takeToken } from "../navigation";

export function InvitationPage() {
  const api = useApi();
  const [token] = useState(() => {
    const taken = takeToken();
    if (taken) pendingInvitation.keep(taken);
    return taken ?? pendingInvitation.read();
  });
  // Being signed out is a normal answer here, so it is not an error of the page.
  const { data: person, isPending } = useQuery({
    queryKey: ["invitation", "person"],
    queryFn: () =>
      api.start().then(
        ({ user }) => user,
        (error: unknown) => {
          if (error instanceof ApiError && error.code === "UNAUTHENTICATED") return null;
          throw error;
        },
      ),
  });
  if (!token) {
    return <p>This page needs the link from your invitation email.</p>;
  }
  if (isPending) return <Loading />;
  if (!person) {
    return (
      <>
        <p>
          You are invited to join an organization on Vulto. Use the email address that the
          invitation was sent to.
        </p>
        <p>
          <TextLink href="/sign-up">Create your account</TextLink>
        </p>
        <p>
          <TextLink href="/sign-in">I have an account already</TextLink>
        </p>
      </>
    );
  }
  return <Accept token={token} email={person.email} />;
}

function Accept({ token, email }: { token: string; email: string }) {
  const accept = useCommand(tenancy.acceptInvitation);
  const { client } = useApi();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  async function join(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      await accept({ token });
      pendingInvitation.forget();
      startOver("/");
    } catch (caught) {
      setError(messageOf(caught));
      setPending(false);
      if (caught instanceof ApiError && caught.code === "INVITATION_INVALID") {
        pendingInvitation.forget();
      }
    }
  }
  /** The link in the email keeps working; signing in no longer leads here. */
  function skip(): void {
    pendingInvitation.forget();
    startOver("/");
  }
  return (
    <>
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      <p>You are signed in as {email}.</p>
      <div className="stack">
        <Button variant="primary" isPending={isPending} onPress={() => void join()}>
          Join the organization
        </Button>
        <Button variant="ghost" onPress={() => void signOut(client)}>
          Use another account
        </Button>
        <Button variant="ghost" onPress={skip}>
          Not now
        </Button>
      </div>
    </>
  );
}
