import { delivery, people } from "@vps/contracts";
import { me, type QueryResult } from "@vps/api-client";
import { dayText } from "@vps/api-client/format";
import {
  messageOf,
  useActiveMembership,
  useApiLookup,
  useApiQuery,
  useCommand,
  useSeesColleagues,
} from "@vps/api-client/react";
import {
  Button,
  ConfirmDialog,
  formatDuration,
  InlineAlert,
  ObjectPage,
  ObjectPageSection,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
  StatusLabel,
  taskStatusLabels,
  TextArea,
  TextLink,
} from "@vps/ui";
import { useState } from "react";
import { ProblemNotice } from "./TaskParts";
import {
  day,
  priorityOptions,
  taskStatusOptions,
  type TaskRow,
  type TaskStatus,
} from "./text";
import { useTaskChanges, type TaskChange } from "./useTaskChanges";

type Task = QueryResult<typeof delivery.task>;
type Change = (change: TaskChange) => void;

/** One task, at `/t/{public id}`. A change is saved as soon as it is made. */
export function TaskPage({
  publicId,
  onDeleted,
}: {
  publicId: string;
  onDeleted: (projectPublicId: string) => void;
}) {
  const task = useApiQuery(delivery.task, { publicId });
  const { change: changeTask, restore, problem } = useTaskChanges();
  const [isDeleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteTask = useCommand(delivery.deleteTask);
  const change: Change = (next) => void changeTask(task, next);
  const isCancelled = task.status === "cancelled";
  const mayChange = task.canEdit && !isCancelled;

  return (
    <ObjectPage
      title={task.title}
      {...(mayChange
        ? {
            onTitleChange: (title: string) => change({ details: { title } }),
            editTitleLabel: "Edit title",
          }
        : {})}
      titleMeta={
        <span className="admin-actions">
          <span className="quiet">{task.key}</span>
          {task.isOverdue ? <StatusLabel tone="danger">Overdue</StatusLabel> : null}
        </span>
      }
      panel={
        <PanelStack>
          <PanelSection title="Properties">
            {mayChange ? <Editors task={task} change={change} /> : <Values task={task} />}
          </PanelSection>
          {task.canEdit ? (
            <div className="admin-actions">
              {isCancelled ? (
                <Button size="sm" onPress={() => void restore(task)}>
                  Restore task
                </Button>
              ) : null}
              <Button size="sm" onPress={() => setDeleting(true)}>
                Delete task…
              </Button>
            </div>
          ) : null}
        </PanelStack>
      }
    >
      <ProblemNotice problem={problem} onAgain={change} />
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      {mayChange ? (
        <Description
          // A newer text from the server replaces the draft.
          key={task.description}
          text={task.description}
          onSave={(description) => change({ details: { description } })}
        />
      ) : (
        <ObjectPageSection title="Description">
          <p className={task.description ? "written" : "quiet"}>
            {task.description || "No description."}
          </p>
        </ObjectPageSection>
      )}
      {isDeleting ? (
        <ConfirmDialog
          isOpen
          onOpenChange={() => setDeleting(false)}
          title={`Delete ${task.key}?`}
          description="It disappears from the project for everybody."
          actionLabel="Delete task"
          onAction={async () => {
            await deleteTask({ taskId: task.id, version: task.version });
            onDeleted(task.project.publicId);
          }}
          onError={(caught) => setError(messageOf(caught))}
        />
      ) : null}
    </ObjectPage>
  );
}

function Description({ text, onSave }: { text: string; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState(text);
  const isChanged = draft.trim() !== text;
  return (
    <div className="stack stack--tight">
      <TextArea
        label="Description"
        placeholder="What does somebody need to know to do this?"
        rows={6}
        value={draft}
        onChange={setDraft}
      />
      {isChanged ? (
        <div className="admin-actions">
          <Button size="sm" variant="primary" onPress={() => onSave(draft.trim())}>
            Save description
          </Button>
          <Button size="sm" onPress={() => setDraft(text)}>
            Discard changes
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const priorityText = (task: TaskRow) =>
  priorityOptions.find(({ id }) => id === task.priority)?.label ?? "";
const valueOf = (value: string | undefined) => (value ? { value } : {});
const dateValue = (date: string | null) => valueOf(date ? dayText(date) : undefined);
const estimateValue = (minutes: number | null) =>
  valueOf(minutes === null ? undefined : formatDuration(minutes));

function ProjectRow({ project }: Pick<TaskRow, "project">) {
  return (
    <PropertyRow label="Project">
      <TextLink variant="standalone" href={`/p/${project.publicId}/tasks`}>
        {project.name}
      </TextLink>
    </PropertyRow>
  );
}

function Values({ task }: { task: Task }) {
  return (
    <PropertyList aria-label="Properties">
      <PropertyRow label="Status" value={taskStatusLabels[task.status]} />
      <PropertyRow label="Assignee" {...valueOf(task.assignee?.fullName)} />
      <PropertyRow label="Priority" value={priorityText(task)} />
      <PropertyRow label="Start date" {...dateValue(task.startDate)} />
      <PropertyRow label="Due date" {...dateValue(task.dueDate)} />
      <PropertyRow label="Estimate" {...estimateValue(task.estimateMinutes)} />
      <ProjectRow project={task.project} />
    </PropertyList>
  );
}

function Editors({ task, change }: { task: Task; change: Change }) {
  const { startDate, dueDate, estimateMinutes } = task;
  return (
    <PropertyList aria-label="Properties">
      <PropertyRow
        label="Status"
        value={taskStatusLabels[task.status]}
        options={taskStatusOptions}
        selectedKey={task.status}
        onSelectionChange={(key) => change({ status: key as TaskStatus })}
      />
      <AssigneeRow task={task} change={change} />
      <PropertyRow
        label="Priority"
        value={priorityText(task)}
        options={priorityOptions}
        selectedKey={task.priority}
        onSelectionChange={(key) =>
          change({ details: { priority: key as TaskRow["priority"] } })
        }
      />
      <PropertyRow
        label="Start date"
        {...dateValue(startDate)}
        calendar={{
          value: startDate ? day(startDate) : null,
          ...(dueDate ? { maxValue: day(dueDate) } : {}),
          clearLabel: "Clear date",
          onChange: (date) => change({ details: { startDate: date } }),
        }}
      />
      <PropertyRow
        label="Due date"
        {...dateValue(dueDate)}
        calendar={{
          value: dueDate ? day(dueDate) : null,
          ...(startDate ? { minValue: day(startDate) } : {}),
          clearLabel: "Clear date",
          onChange: (date) => change({ details: { dueDate: date } }),
        }}
      />
      <PropertyRow
        label="Estimate"
        {...estimateValue(estimateMinutes)}
        duration={{
          value: estimateMinutes,
          onChange: (minutes) => change({ details: { estimateMinutes: minutes } }),
        }}
      />
      <ProjectRow project={task.project} />
    </PropertyList>
  );
}

/** A Member gives a task to themselves or to nobody; the others choose anybody. */
function AssigneeRow({ task, change }: { task: Task; change: Change }) {
  const seesColleagues = useSeesColleagues();
  const { personId } = useActiveMembership();
  const { user } = useApiQuery(me, {});
  const everybody = useApiLookup(
    people.people,
    seesColleagues ? { status: "active", limit: 500 } : null,
  ).data?.items.filter((person) => "id" in person);
  const choices = everybody ?? [{ id: personId, fullName: user.displayName }];
  // A Member knows a colleague by name only, so the current one is there without an id.
  const { assignee } = task;
  return (
    <PropertyRow
      label="Assignee"
      {...valueOf(assignee?.fullName)}
      options={[
        { id: "nobody", label: "Nobody" },
        ...choices.map(({ id, fullName }) => ({ id, label: fullName })),
      ]}
      selectedKey={assignee ? (assignee.id ?? null) : "nobody"}
      onSelectionChange={(key) =>
        change({ assignee: choices.find(({ id }) => id === key) ?? null })
      }
    />
  );
}
