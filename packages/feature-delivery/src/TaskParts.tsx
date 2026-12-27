import { delivery } from "@vps/contracts";
import {
  Button,
  InlineAlert,
  MenuItem,
  MenuTrigger,
  TaskStatusIcon,
  taskStatusLabels,
} from "@vps/ui";
import type { TaskChange, TaskProblem } from "./useTaskChanges";
import type { TaskRow, TaskStatus } from "./text";

/** The status of a task in a list, as a menu for whoever may change it. */
export function StatusMenu({
  task,
  onChange,
  onRestore,
}: {
  task: TaskRow;
  onChange: (status: TaskStatus) => void;
  onRestore: () => void;
}) {
  const label = taskStatusLabels[task.status];
  const status = (
    <span className="name">
      <TaskStatusIcon status={task.status} size="sm" decorative />
      {label}
    </span>
  );
  if (!task.canEdit) return status;
  const name = `Status of ${task.key}: ${label}`;
  return (
    <MenuTrigger
      aria-label={name}
      onAction={(key) => {
        if (key === "restore") onRestore();
        else if (key !== task.status) onChange(key as TaskStatus);
      }}
      trigger={
        <Button variant="ghost" size="sm" aria-label={name}>
          {status}
        </Button>
      }
    >
      {task.status === "cancelled" ? (
        <MenuItem id="restore">Restore task</MenuItem>
      ) : (
        delivery.taskStatuses.map((id) => (
          <MenuItem key={id} id={id}>
            {taskStatusLabels[id]}
          </MenuItem>
        ))
      )}
    </MenuTrigger>
  );
}

/** What went wrong with a change of a task. Nobody's work is overwritten (ARC-002 §6). */
export function ProblemNotice({
  problem,
  onAgain,
}: {
  problem: TaskProblem | null;
  onAgain?: (change: TaskChange) => void;
}) {
  if (!problem) return null;
  const { again, key, message } = problem;
  if (!again)
    return <InlineAlert tone="danger" raisedBy="action" description={message} />;
  return (
    <InlineAlert
      tone="warning"
      raisedBy="action"
      title={`Somebody else changed ${key} first`}
      description="You see their version now. Your change was not saved."
      {...(onAgain
        ? { action: { label: "Apply my change", onAction: () => onAgain(again) } }
        : {})}
    />
  );
}
