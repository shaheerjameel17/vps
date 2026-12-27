import { delivery } from "@vps/contracts";
import { newId } from "@vps/api-client";
import { useApiPages, useApiQuery, useCommand, useForm } from "@vps/api-client/react";
import {
  Button,
  EmptyState,
  FilterChip,
  InlineAlert,
  ListTodo,
  PageTitle,
  SegmentedControl,
  TextField,
  type SortDescriptor,
} from "@vps/ui";
import { useState, useTransition } from "react";
import { More } from "./parts";
import { ProblemNotice } from "./TaskParts";
import { TasksTable } from "./TasksTable";
import { isClosed, type Project, type TaskRow } from "./text";
import { useTaskChanges } from "./useTaskChanges";

type Category = "open" | "closed";
type Column = "number" | "title" | "status" | "priority" | "dueDate";

/** The tasks of a project, by status until somebody sorts them another way. */
export function ProjectTasks({ publicId }: { publicId: string }) {
  const project = useApiQuery(delivery.project, { publicId });
  const [category, setCategory] = useState<Category>("open");
  const [isMine, setMine] = useState(false);
  const [sort, setSort] = useState<SortDescriptor>({
    column: "status",
    direction: "ascending",
  });
  const [isPending, startTransition] = useTransition();
  const column = sort.column as Column;
  const { items, ...more } = useApiPages(delivery.tasks, {
    publicId,
    category,
    sort: sort.direction === "ascending" ? column : `-${column}`,
    ...(isMine ? { assignee: "me" as const } : {}),
  });
  const { change, restore, problem } = useTaskChanges();
  const isFiltered = isMine || category === "closed";

  return (
    <div className="admin-page">
      <PageTitle title={`Tasks of ${project.name}`} />
      {isClosed(project) ? null : <NewTask project={project} />}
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
        <FilterChip
          isSelected={isMine}
          onChange={(isSelected) => startTransition(() => setMine(isSelected))}
        >
          Assigned to me
        </FilterChip>
      </div>
      <ProblemNotice
        problem={problem}
        onAgain={(again) => {
          const task = items.find(({ key }) => key === problem?.key);
          if (task) void change(task, again);
        }}
      />
      <TasksTable
        label="Tasks"
        tasks={items}
        isGrouped={column === "status"}
        isPending={isPending}
        sort={sort}
        onSort={(next) => startTransition(() => setSort(next))}
        onStatus={(task: TaskRow, status) => void change(task, { status })}
        onRestore={(task: TaskRow) => void restore(task)}
        renderEmptyState={() => (
          <EmptyState
            size="inline"
            icon={ListTodo}
            title={isFiltered ? "No such tasks" : "No open tasks"}
            description={
              isFiltered
                ? "Show other tasks with the choices above."
                : "Add the first thing that has to be done."
            }
          />
        )}
      />
      <More {...more} />
    </div>
  );
}

/** A title and Enter; everything else is on the task's own page. */
function NewTask({ project }: { project: Project }) {
  const [draft, setDraft] = useState(() => ({ taskId: newId(), title: "" }));
  const create = useCommand(delivery.createTask);
  const form = useForm({
    schema: delivery.createTask.input,
    read: () => ({ ...draft, projectId: project.id }),
    submit: async (input) => {
      await create(input);
      setDraft({ taskId: newId(), title: "" });
    },
  });
  return (
    <form className="stack stack--tight" {...form.formProps}>
      <div className="add-line">
        <TextField
          {...form.field("title")}
          label="New task"
          placeholder="What has to be done?"
          value={draft.title}
          onChange={(title) => setDraft((now) => ({ ...now, title }))}
          autoComplete="off"
        />
        <Button type="submit" isPending={form.isPending}>
          Add task
        </Button>
      </div>
      {form.error ? (
        <InlineAlert tone="danger" raisedBy="action" description={form.error} />
      ) : null}
    </form>
  );
}
