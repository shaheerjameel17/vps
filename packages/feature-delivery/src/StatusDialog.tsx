import { delivery } from "@vps/contracts";
import { daysText } from "@vps/api-client/format";
import { useApiQuery, useCommand, useForm } from "@vps/api-client/react";
import { formatDuration, FormDialog, InlineAlert, TextArea } from "@vps/ui";
import { Suspense } from "react";
import { WorkList } from "./parts";
import { isClosed, type Project } from "./text";

export type StatusStep =
  "confirm" | "start" | "hold" | "resume" | "complete" | "cancel" | "reopen";

const steps: Record<
  StatusStep,
  { label: string; title: string; description: string; needsReason?: true }
> = {
  confirm: {
    label: "Confirm project",
    title: "Confirm this project?",
    description: "The work was won. Its allocations count as committed from now on.",
  },
  start: {
    label: "Start project",
    title: "Start this project?",
    description: "Work on it has begun.",
  },
  hold: {
    label: "Put on hold",
    title: "Put this project on hold?",
    description: "Its allocations and tasks stay as they are.",
    needsReason: true,
  },
  resume: {
    label: "Resume project",
    title: "Resume this project?",
    description: "Work on it goes on.",
  },
  complete: {
    label: "Complete project",
    title: "Complete this project?",
    description: "Its allocations end today. Open tasks stay as they are.",
  },
  cancel: {
    label: "Cancel project",
    title: "Cancel this project?",
    description: "Its allocations end today and its open tasks are cancelled.",
    needsReason: true,
  },
  reopen: {
    label: "Reopen project",
    title: "Reopen this project?",
    description: "It is active again. Allocations that ended stay ended.",
    needsReason: true,
  },
};
export const stepLabel = (step: StatusStep) => steps[step].label;

/** What can happen next to a project, the usual step first (DOM-005 §2). */
export function nextSteps(project: Project): StatusStep[] {
  switch (project.status) {
    case "tentative":
      return ["confirm", "cancel"];
    case "confirmed":
      return ["start", "cancel"];
    case "active":
      return ["complete", "hold", "cancel"];
    case "on_hold":
      return ["resume", "complete", "cancel"];
    case "completed":
      return ["reopen"];
    case "cancelled":
      return [];
  }
}

const commands = {
  confirm: delivery.confirmProject,
  start: delivery.startProject,
  hold: delivery.holdProject,
  resume: delivery.resumeProject,
  complete: delivery.completeProject,
  cancel: delivery.cancelProject,
  reopen: delivery.reopenProject,
};

/** Says what a change of status does to other work, before it happens. */
export function StatusDialog(props: {
  project: Project;
  step: StatusStep;
  onClose: () => void;
}) {
  return (
    <Suspense fallback={null}>
      <Status {...props} />
    </Suspense>
  );
}

function Status({
  project,
  step,
  onClose,
}: {
  project: Project;
  step: StatusStep;
  onClose: () => void;
}) {
  const { label, title, description, needsReason } = steps[step];
  const command = commands[step];
  const run = useCommand(command);
  const form = useForm({
    schema: command.input,
    read: ({ reason }) => ({
      projectId: project.id,
      version: project.version,
      ...(needsReason ? { reason } : {}),
    }),
    submit: async (input) => {
      // One of seven commands, each with the input that its own schema has just checked.
      await run(input as Parameters<typeof run>[0]);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={title}
      description={description}
      actionLabel={label}
      isDanger={step === "cancel"}
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      {isClosed(project) ? null : <Consequences project={project} step={step} />}
      {needsReason ? <TextArea {...form.field("reason")} label="Reason" /> : null}
    </FormDialog>
  );
}

function Consequences({ project, step }: { project: Project; step: StatusStep }) {
  const { conflicts, ending, openTasks } = useApiQuery(delivery.projectConsequences, {
    publicId: project.publicId,
  });
  if (step === "confirm" && conflicts.length > 0) {
    return (
      <InlineAlert
        tone="warning"
        raisedBy="action"
        title="These people will have more work than time"
        description={
          <ul className="plain-list">
            {conflicts.map(({ personId, fullName, days }) => {
              const [first, last] = [days[0], days.at(-1)];
              const most = Math.max(...days.map(({ excess }) => excess));
              return (
                <li key={personId}>
                  {first && last
                    ? `${fullName}: ${days.length === 1 ? "1 day" : `${days.length} days`} in ${daysText(first.date, last.date)}, up to ${formatDuration(most)} over`
                    : fullName}
                </li>
              );
            })}
          </ul>
        }
      />
    );
  }
  if (step !== "complete" && step !== "cancel") return null;
  return (
    <div className="stack stack--tight">
      {ending.length > 0 ? (
        <>
          <p>Allocations that end:</p>
          <WorkList items={ending} />
        </>
      ) : (
        <p className="quiet">No allocations end.</p>
      )}
      {openTasks > 0 ? (
        <p>
          {`${openTasks} open ${openTasks === 1 ? "task" : "tasks"} ${step === "cancel" ? "will be cancelled" : "will stay open"}.`}
        </p>
      ) : null}
    </div>
  );
}
