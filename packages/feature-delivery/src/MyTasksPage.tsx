import { delivery } from "@vps/contracts";
import { useApiPages } from "@vps/api-client/react";
import { EmptyState, PageTitle, SquareCheck } from "@vps/ui";
import { More } from "./parts";
import { ProblemNotice } from "./TaskParts";
import { TasksTable } from "./TasksTable";
import { useTaskChanges } from "./useTaskChanges";

/** The open tasks of whoever is signed in, the ones that are due first on top. */
export function MyTasksPage() {
  const { items, ...more } = useApiPages(delivery.myTasks, {});
  const { change, restore, problem } = useTaskChanges();
  return (
    <div className="admin-page">
      <PageTitle
        title="My work"
        description="Your open tasks, what is due first on top."
      />
      <ProblemNotice
        problem={problem}
        onAgain={(again) => {
          const task = items.find(({ key }) => key === problem?.key);
          if (task) void change(task, again);
        }}
      />
      <TasksTable
        label="My open tasks"
        tasks={items}
        showsProject
        onStatus={(task, status) => void change(task, { status })}
        onRestore={(task) => void restore(task)}
        renderEmptyState={() => (
          <EmptyState
            icon={SquareCheck}
            title="Nothing to do"
            description="Tasks that are assigned to you show here."
            link={{ label: "Go to Projects", href: "/projects" }}
          />
        )}
      />
      <More {...more} />
    </div>
  );
}
