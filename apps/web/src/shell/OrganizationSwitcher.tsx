import { me, switchOrganization } from "@vps/api-client";
import {
  messageOf,
  useActiveMembership,
  useApiQuery,
  useCommand,
} from "@vps/api-client/react";
import { useRouter } from "@tanstack/react-router";
import {
  Check,
  InlineAlert,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Plus,
  SidebarSwitcher,
} from "@vps/ui";
import { useState } from "react";
import { startOver } from "../navigation";

/** The organizations of this person. Only the active one is known to the rest of the page. */
export function OrganizationSwitcher() {
  const router = useRouter();
  const { organizations } = useApiQuery(me, {});
  const { organizationId } = useActiveMembership();
  const switchTo = useCommand(switchOrganization);
  const [error, setError] = useState<string | null>(null);
  const name = organizations.find(({ id }) => id === organizationId)?.name ?? "";

  async function choose(key: string): Promise<void> {
    if (key === "new") return router.navigate({ to: "/organizations/new" });
    if (key === organizationId) return;
    setError(null);
    try {
      await switchTo({ organizationId: key });
      startOver("/");
    } catch (caught) {
      setError(messageOf(caught));
    }
  }

  return (
    <>
      <SidebarSwitcher
        label={name}
        menuLabel="Organizations"
        onAction={(key) => void choose(String(key))}
      >
        <MenuSection title="Organizations">
          {organizations.map((organization) => (
            <MenuItem
              key={organization.id}
              id={organization.id}
              {...(organization.id === organizationId ? { icon: Check } : {})}
            >
              {organization.name}
            </MenuItem>
          ))}
        </MenuSection>
        <MenuSeparator />
        <MenuItem id="new" icon={Plus}>
          Create an organization
        </MenuItem>
      </SidebarSwitcher>
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
    </>
  );
}
