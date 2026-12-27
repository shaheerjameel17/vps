import { daysText } from "@vps/api-client/format";
import {
  StatusCell,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextLink,
  type SortDescriptor,
} from "@vps/ui";
import type { ReactNode } from "react";
import { projectStatuses, type ProjectRow } from "./text";

/** Projects, one line each. With `sort`, the names of the columns sort them. */
export function ProjectsTable({
  label,
  projects,
  isOfClient = false,
  isPending = false,
  sort,
  onSort,
  renderEmptyState,
}: {
  label: string;
  projects: readonly ProjectRow[];
  /** On the page of a client, which leaves less room and says whose they are. */
  isOfClient?: boolean;
  isPending?: boolean;
  sort?: SortDescriptor;
  onSort?: (sort: SortDescriptor) => void;
  renderEmptyState?: () => ReactNode;
}) {
  const allowsSorting = sort !== undefined;
  return (
    <Table
      aria-label={label}
      isPending={isPending}
      {...(sort ? { sortDescriptor: sort } : {})}
      {...(onSort ? { onSortChange: onSort } : {})}
      {...(renderEmptyState ? { renderEmptyState } : {})}
    >
      <TableHeader>
        <TableColumn id="code" defaultWidth={120} allowsSorting={allowsSorting}>
          Code
        </TableColumn>
        <TableColumn
          id="name"
          isRowHeader
          defaultWidth="1fr"
          minWidth={200}
          allowsSorting={allowsSorting}
        >
          Project
        </TableColumn>
        {isOfClient ? null : <TableColumn defaultWidth={180}>Client</TableColumn>}
        <TableColumn defaultWidth={160}>Status</TableColumn>
        {isOfClient ? null : (
          <TableColumn defaultWidth={180}>Project manager</TableColumn>
        )}
        <TableColumn id="startDate" defaultWidth={220} allowsSorting={allowsSorting}>
          Dates
        </TableColumn>
      </TableHeader>
      <TableBody>
        {projects.map((project) => {
          const status = projectStatuses[project.status];
          return (
            <TableRow key={project.id} id={project.id} textValue={project.name}>
              <TextCell isMuted>{project.code}</TextCell>
              <TableCell>
                <TextLink variant="standalone" href={`/p/${project.publicId}`}>
                  {project.name}
                </TextLink>
              </TableCell>
              {isOfClient ? null : (
                <TextCell isMuted={!project.client}>
                  {project.client?.name ?? "Internal"}
                </TextCell>
              )}
              <StatusCell tone={status.tone}>
                {project.probability === null
                  ? status.label
                  : `${status.label} · ${project.probability}%`}
              </StatusCell>
              {isOfClient ? null : <TextCell>{project.projectManager.fullName}</TextCell>}
              <TextCell>{daysText(project.startDate, project.endDate)}</TextCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
