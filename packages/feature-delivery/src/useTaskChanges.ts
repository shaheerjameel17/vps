import { delivery } from "@vps/contracts";
import { ApiError } from "@vps/api-client";
import { messageOf, useCommand } from "@vps/api-client/react";
import { useState } from "react";
import type { TaskRow, TaskStatus } from "./text";

type Details = Partial<{
  title: string;
  description: string;
  startDate: string | null;
  dueDate: string | null;
  estimateMinutes: number | null;
  priority: TaskRow["priority"];
}>;
export type TaskChange =
  | { status: TaskStatus }
  | { assignee: { id: string; fullName: string } | null }
  | { details: Details };
type EditedTask = Pick<TaskRow, "id" | "version" | "key">;

/** What went wrong with a change, and the change itself if it can be made again. */
export type TaskProblem = {
  key: string;
  message: string;
  /** Somebody else changed the task first: theirs is on screen, and this one is kept. */
  again: TaskChange | null;
};

/**
 * Changes a task on screen at once, and takes the change back if the server refuses it. When
 * somebody else was first, their version stays and the person decides (ARC-002 §6).
 */
export function useTaskChanges() {
  const [problem, setProblem] = useState<TaskProblem | null>(null);
  const updateTask = useCommand(delivery.updateTask, {
    edit: ({ taskId, version, ...changes }) => ({
      id: taskId,
      changes: { ...changes, version: version + 1 },
    }),
  });
  const changeStatus = useCommand(delivery.changeTaskStatus, {
    edit: ({ taskId, version, status }) => ({
      id: taskId,
      changes: { status, version: version + 1 },
    }),
  });
  const restore = useCommand(delivery.restoreTask);
  // The input has only the id, and the person's name shows until the server has answered.
  const [names] = useState(() => new Map<string, string>());
  const assign = useCommand(delivery.assignTask, {
    edit: ({ taskId, version, assigneeId }) => ({
      id: taskId,
      changes: {
        assignee: assigneeId
          ? { id: assigneeId, fullName: names.get(assigneeId) ?? "" }
          : null,
        version: version + 1,
      },
    }),
  });

  async function change(task: EditedTask, change: TaskChange): Promise<void> {
    setProblem(null);
    const { id: taskId, version, key } = task;
    try {
      if ("status" in change) {
        await changeStatus({ taskId, version, status: change.status });
      } else if ("assignee" in change) {
        const { assignee } = change;
        if (assignee) names.set(assignee.id, assignee.fullName);
        await assign({ taskId, version, assigneeId: assignee?.id ?? null });
      } else await updateTask({ taskId, version, ...change.details });
    } catch (error) {
      const isConflict = error instanceof ApiError && error.code === "VERSION_CONFLICT";
      setProblem({ key, message: messageOf(error), again: isConflict ? change : null });
    }
  }

  return {
    change,
    problem,
    dismiss: () => setProblem(null),
    /** Takes a cancelled task up again. */
    restore: async ({ id: taskId, version, key }: EditedTask): Promise<void> => {
      setProblem(null);
      try {
        await restore({ taskId, version });
      } catch (error) {
        setProblem({ key, message: messageOf(error), again: null });
      }
    },
  };
}
