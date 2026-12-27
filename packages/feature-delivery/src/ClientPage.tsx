import { clients, delivery } from "@vps/contracts";
import { messageOf, useApiPages, useApiQuery, useCommand } from "@vps/api-client/react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FolderKanban,
  InlineAlert,
  ObjectPage,
  ObjectPageSection,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
  StatusLabel,
} from "@vps/ui";
import { useState } from "react";
import { ClientDialog } from "./ClientDialog";
import { More } from "./parts";
import { ProjectsTable } from "./ProjectsTable";

/** One client, at `/c/{public id}`, with its projects. */
export function ClientPage({ publicId }: { publicId: string }) {
  const client = useApiQuery(clients.client, { publicId });
  const { items, ...more } = useApiPages(delivery.projects, {
    clientId: client.id,
    sort: "-startDate",
  });
  const [open, setOpen] = useState<"edit" | "archive" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const archive = useCommand(clients.archiveClient);
  const restore = useCommand(clients.restoreClient);
  const isArchived = client.status === "archived";
  const step = { clientId: client.id, version: client.version };

  return (
    <ObjectPage
      title={client.name}
      titleMeta={
        <span className="admin-actions">
          <span className="quiet">{client.code}</span>
          <StatusLabel tone={isArchived ? "neutral" : "success"}>
            {isArchived ? "Archived" : "Active"}
          </StatusLabel>
        </span>
      }
      panel={
        <PanelStack>
          <PanelSection title="Properties">
            <PropertyList aria-label="Properties">
              <PropertyRow label="Code" value={client.code} />
              <PropertyRow label="Currency" value={client.currency} />
              <PropertyRow
                label="Time zone"
                value={client.timeZone.replaceAll("_", " ")}
              />
            </PropertyList>
          </PanelSection>
          <div className="admin-actions">
            {isArchived ? (
              <Button
                size="sm"
                onPress={() => {
                  setError(null);
                  restore(step).catch((caught: unknown) => setError(messageOf(caught)));
                }}
              >
                Restore client
              </Button>
            ) : (
              <>
                <Button size="sm" onPress={() => setOpen("edit")}>
                  Edit client
                </Button>
                <Button size="sm" onPress={() => setOpen("archive")}>
                  Archive…
                </Button>
              </>
            )}
          </div>
        </PanelStack>
      }
    >
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      <ObjectPageSection title="Projects">
        {items.length === 0 ? (
          <EmptyState
            size="inline"
            icon={FolderKanban}
            title="No projects yet"
            description="Projects for this client show here."
            link={{ label: "Go to Projects", href: "/projects" }}
          />
        ) : (
          <ProjectsTable label="Projects" projects={items} isOfClient />
        )}
        <More {...more} />
      </ObjectPageSection>
      {open === "edit" ? (
        <ClientDialog client={client} onClose={() => setOpen(null)} />
      ) : null}
      {open === "archive" ? (
        <ConfirmDialog
          isOpen
          onOpenChange={() => setOpen(null)}
          title={`Archive ${client.name}?`}
          description="It leaves the list of clients. You can restore it. A client with open projects cannot be archived."
          actionLabel="Archive client"
          onAction={() => archive(step)}
          onError={(caught) => setError(messageOf(caught))}
        />
      ) : null}
    </ObjectPage>
  );
}
