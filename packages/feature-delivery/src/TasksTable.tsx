import {
  Avatar,
  DurationCell,
  PriorityCell,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableGroup,
  TableHeader,
  TableRow,
  TaskStatusIcon,
  taskStatusLabels,
  TextCell,
  TextLink,
  type SortDescriptor,
} from "@vps/ui";
import { dayText } from "@vps/api-client/format";
import type { ReactNode } from "react";
import { StatusMenu } from "./TaskParts";
import { type TaskRow, type TaskStatus } from "./text";

/** Tasks, one line each; the status can be changed from the list. */
export function TasksTable({
  label,
  tasks,
  showsProject = false,
  isGrouped = false,
  isPending = false,
  sort,
  onSort,
  onStatus,
  onRestore,
  renderEmptyState,
}: {
  label: string;
  tasks: readonly TaskRow[];
  showsProject?: boolean;
  /** In groups by status. The tasks have to come in that order. */
  isGrouped?: boolean;
  isPending?: boolean;
  sort?: SortDescriptor;
  onSort?: (sort: SortDescriptor) => void;
  onStatus: (task: TaskRow, status: TaskStatus) => void;
  onRestore: (task: TaskRow) => void;
  renderEmptyState: () => ReactNode;
}) {
  const allowsSorting = sort !== undefined;
  const row = (task: TaskRow) => (
    <TableRow key={task.id} id={task.id} textValue={`${task.key} ${task.title}`}>
      <TextCell isMuted>{task.key}</TextCell>
      <TableCell>
        <TextLink variant="standalone" href={`/t/${task.publicId}`}>
          {task.title}
        </TextLink>
      </TableCell>
      {showsProject ? <TextCell>{task.project.name}</TextCell> : null}
      <TableCell>
        <span className={task.canEdit ? "status-menu" : undefined}>
          <StatusMenu
            task={task}
            onChange={(status) => onStatus(task, status)}
            onRestore={() => onRestore(task)}
          />
        </span>
      </TableCell>
      {showsProject ? null : (
        <TableCell>
          {task.assignee ? (
            <span className="name">
              <Avatar name={task.assignee.fullName} size="sm" decorative />
              {task.assignee.fullName}
            </span>
          ) : null}
        </TableCell>
      )}
      <PriorityCell priority={task.priority} />
      {task.isOverdue && task.dueDate ? (
        <TableCell>
          <StatusLabel tone="danger">{`${dayText(task.dueDate)}, overdue`}</StatusLabel>
        </TableCell>
      ) : (
        <TextCell>{task.dueDate ? dayText(task.dueDate) : undefined}</TextCell>
      )}
      <DurationCell
        {...(task.estimateMinutes === null ? {} : { minutes: task.estimateMinutes })}
      />
    </TableRow>
  );
  const statuses = [...new Set(tasks.map(({ status }) => status))];
  return (
    <Table
      aria-label={label}
      isPending={isPending}
      renderEmptyState={renderEmptyState}
      {...(sort ? { sortDescriptor: sort } : {})}
      {...(onSort ? { onSortChange: onSort } : {})}
    >
      <TableHeader>
        <TableColumn id="number" defaultWidth={152} allowsSorting={allowsSorting}>
          Key
        </TableColumn>
        <TableColumn
          id="title"
          isRowHeader
          defaultWidth="1fr"
          minWidth={240}
          allowsSorting={allowsSorting}
        >
          Task
        </TableColumn>
        {showsProject ? <TableColumn defaultWidth={200}>Project</TableColumn> : null}
        <TableColumn id="status" defaultWidth={150} allowsSorting={allowsSorting}>
          Status
        </TableColumn>
        {showsProject ? null : <TableColumn defaultWidth={180}>Assignee</TableColumn>}
        <TableColumn id="priority" defaultWidth={112} allowsSorting={allowsSorting}>
          Priority
        </TableColumn>
        <TableColumn id="dueDate" defaultWidth={180} allowsSorting={allowsSorting}>
          Due
        </TableColumn>
        <TableColumn defaultWidth={104} align="end">
          Estimate
        </TableColumn>
      </TableHeader>
      <TableBody>
        {isGrouped
          ? statuses.map((status) => (
              <TableGroup
                key={status}
                label={taskStatusLabels[status]}
                glyph={<TaskStatusIcon status={status} size="sm" decorative />}
              >
                {tasks.filter((task) => task.status === status).map(row)}
              </TableGroup>
            ))
          : tasks.map(row)}
      </TableBody>
    </Table>
  );
}
