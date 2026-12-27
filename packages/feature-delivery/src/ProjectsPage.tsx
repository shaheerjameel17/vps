import { delivery } from "@vps/contracts";
import { useActiveMembership, useApiPages } from "@vps/api-client/react";
import {
  Button,
  EmptyState,
  FolderKanban,
  PageTitle,
  Plus,
  SegmentedControl,
  type SortDescriptor,
} from "@vps/ui";
import { useState, useTransition } from "react";
import { NewProjectDialog } from "./ProjectDialogs";
import { More } from "./parts";
import { ProjectsTable } from "./ProjectsTable";

type Category = "open" | "closed";
type Column = "name" | "code" | "startDate";

/** The projects that the person may see. */
export function ProjectsPage({ onOpen }: { onOpen: (publicId: string) => void }) {
  const mayCreate = useActiveMembership().capabilities.includes(
    "delivery.project.create",
  );
  const [category, setCategory] = useState<Category>("open");
  const [sort, setSort] = useState<SortDescriptor>({
    column: "code",
    direction: "ascending",
  });
  const [isPending, startTransition] = useTransition();
  const [isAdding, setAdding] = useState(false);
  const column = sort.column as Column;
  const { items, ...more } = useApiPages(delivery.projects, {
    category,
    sort: sort.direction === "ascending" ? column : `-${column}`,
  });
  return (
    <div className="admin-page">
      <PageTitle
        title="Projects"
        description="Work that may come, and work that was won."
        actions={
          mayCreate ? (
            <Button variant="primary" iconStart={Plus} onPress={() => setAdding(true)}>
              New project
            </Button>
          ) : null
        }
      />
      <div className="bar">
        <SegmentedControl
          aria-label="Show"
          items={[
            { id: "open", label: "Open" },
            { id: "closed", label: "Closed" },
          ]}
          selectedKey={category}
          onSelectionChange={(key) => startTransition(() => setCategory(key as Category))}
        />
      </div>
      <ProjectsTable
        label="Projects"
        projects={items}
        isPending={isPending}
        sort={sort}
        onSort={(next) => startTransition(() => setSort(next))}
        renderEmptyState={() =>
          category === "open" ? (
            <EmptyState
              icon={FolderKanban}
              title="No open projects"
              description={
                mayCreate
                  ? "Add work that you expect or have won."
                  : "Projects that you work on show here."
              }
              {...(mayCreate
                ? { action: { label: "New project", onAction: () => setAdding(true) } }
                : {})}
            />
          ) : (
            <EmptyState
              size="inline"
              icon={FolderKanban}
              title="No closed projects"
              description="Completed and cancelled projects show here."
            />
          )
        }
      />
      <More {...more} />
      {isAdding ? (
        <NewProjectDialog onCreated={onOpen} onClose={() => setAdding(false)} />
      ) : null}
    </div>
  );
}
