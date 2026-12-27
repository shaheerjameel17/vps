import { tenancy } from "@vps/contracts";
import { messageOf, useApi, useApiQuery, useCommand } from "@vps/api-client/react";
import { getRouteApi } from "@tanstack/react-router";
import { Button, InlineAlert, TextLink } from "@vps/ui";
import { useState } from "react";
import { startOver } from "../navigation";
import { signOut } from "../signOut";

const route = getRouteApi("/entry/organizations");

/** Where a person without an active organization lands: a new one, or one that lost them. */
export function OrganizationsPage() {
  const { ended } = route.useSearch();
  const { client } = useApi();
  const { organizations, user } = useApiQuery(tenancy.me, {});
  const switchTo = useCommand(tenancy.switchOrganization);
  const [error, setError] = useState<string | null>(null);
  async function open(organizationId: string): Promise<void> {
    setError(null);
    try {
      await switchTo({ organizationId });
      startOver("/");
    } catch (caught) {
      setError(messageOf(caught));
    }
  }
  return (
    <>
      {ended ? (
        <InlineAlert
          tone="warning"
          raisedBy="page"
          description="You no longer have access to the organization you were working in."
        />
      ) : null}
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      {organizations.length > 0 ? (
        <ul className="stack plain-list">
          {organizations.map(({ id, name }) => (
            <li key={id}>
              <Button onPress={() => void open(id)}>Open {name}</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          You are not in an organization yet. Create one, or open the link in an
          invitation.
        </p>
      )}
      <p>
        <TextLink href="/organizations/new">Create an organization</TextLink>
      </p>
      <p className="quiet">Signed in as {user.email}</p>
      <div>
        <Button variant="ghost" onPress={() => void signOut(client)}>
          Sign out
        </Button>
      </div>
    </>
  );
}
