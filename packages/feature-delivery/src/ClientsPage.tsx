import { clients } from "@vps/contracts";
import { useApiPages } from "@vps/api-client/react";
import {
  Building2,
  Button,
  EmptyState,
  NumberCell,
  PageTitle,
  Plus,
  SegmentedControl,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextLink,
} from "@vps/ui";
import { useState, useTransition } from "react";
import { ClientDialog } from "./ClientDialog";
import { More } from "./parts";

type Status = "active" | "archived";

/** The companies that projects are for (DOM-003 §2). */
export function ClientsPage({ onOpen }: { onOpen: (publicId: string) => void }) {
  const [status, setStatus] = useState<Status>("active");
  const [isPending, startTransition] = useTransition();
  const [isAdding, setAdding] = useState(false);
  const { items, hasMore, isLoadingMore, loadMore } = useApiPages(clients.clients, {
    status,
    sort: "name",
  });
  return (
    <div className="admin-page">
      <PageTitle
        title="Clients"
        description="The companies you work for."
        actions={
          <Button variant="primary" iconStart={Plus} onPress={() => setAdding(true)}>
            New client
          </Button>
        }
      />
      <div className="bar">
        <SegmentedControl
          aria-label="Show"
          items={[
            { id: "active", label: "Active" },
            { id: "archived", label: "Archived" },
          ]}
          selectedKey={status}
          onSelectionChange={(key) => startTransition(() => setStatus(key as Status))}
        />
      </div>
      <Table
        aria-label="Clients"
        isPending={isPending}
        renderEmptyState={() =>
          status === "active" ? (
            <EmptyState
              icon={Building2}
              title="No clients yet"
              description="Add the first company you work for."
              action={{ label: "New client", onAction: () => setAdding(true) }}
            />
          ) : (
            <EmptyState
              size="inline"
              icon={Building2}
              title="Nothing in the archive"
              description="Clients you no longer work for can go here."
            />
          )
        }
      >
        <TableHeader>
          <TableColumn isRowHeader defaultWidth="1fr" minWidth={200}>
            Name
          </TableColumn>
          <TableColumn defaultWidth={140}>Code</TableColumn>
          <TableColumn defaultWidth={120}>Currency</TableColumn>
          <TableColumn defaultWidth={200}>Time zone</TableColumn>
          <TableColumn defaultWidth={140} align="end">
            Open projects
          </TableColumn>
        </TableHeader>
        <TableBody>
          {items.map((client) => (
            <TableRow key={client.id} id={client.id} textValue={client.name}>
              <TableCell>
                <TextLink variant="standalone" href={`/c/${client.publicId}`}>
                  {client.name}
                </TextLink>
              </TableCell>
              <TextCell>{client.code}</TextCell>
              <TextCell>{client.currency}</TextCell>
              <TextCell>{client.timeZone.replaceAll("_", " ")}</TextCell>
              <NumberCell value={client.openProjects} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <More {...{ hasMore, isLoadingMore, loadMore }} />
      {isAdding ? (
        <ClientDialog onCreated={onOpen} onClose={() => setAdding(false)} />
      ) : null}
    </div>
  );
}
