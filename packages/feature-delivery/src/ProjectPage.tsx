import { delivery, people } from "@vps/contracts";
import { dayText } from "@vps/api-client/format";
import {
  messageOf,
  useActiveMembership,
  useApiList,
  useApiQuery,
  useCommand,
} from "@vps/api-client/react";
import {
  Avatar,
  Button,
  Ellipsis,
  IconButton,
  InlineAlert,
  MenuItem,
  MenuTrigger,
  ObjectPage,
  ObjectPageSection,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
  StatusLabel,
  StatusStepper,
  TextLink,
} from "@vps/ui";
import { useState } from "react";
import { EditProjectDialog } from "./ProjectDialogs";
import { nextSteps, StatusDialog, stepLabel, type StatusStep } from "./StatusDialog";
import { billingModelText, isClosed, projectStatuses, type Project } from "./text";

/** One project, at `/p/{public id}`: where it stands and what it is (PRD-008 §7). */
export function ProjectPage({ publicId }: { publicId: string }) {
  const project = useApiQuery(delivery.project, { publicId });
  const { capabilities } = useActiveMembership();
  const mayManage = capabilities.includes("delivery.project.manage");
  const [open, setOpen] = useState<"edit" | StatusStep | null>(null);
  const status = projectStatuses[project.status];
  const [next, ...others] = nextSteps(project);

  return (
    <ObjectPage
      title={project.name}
      titleMeta={
        <span className="admin-actions">
          <span className="quiet">{project.code}</span>
          <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
        </span>
      }
      panel={
        <PanelStack>
          <Properties project={project} />
          <PanelSection title="People">
            <PropertyList aria-label="People">
              <PropertyRow
                label="Project manager"
                value={project.projectManager.fullName}
              />
              {mayManage && !isClosed(project) ? (
                <Members project={project} />
              ) : (
                <PropertyRow label="Members" value={membersText(project)} />
              )}
            </PropertyList>
          </PanelSection>
        </PanelStack>
      }
    >
      <ObjectPageSection
        title="Status"
        actions={
          mayManage ? (
            <span className="admin-actions">
              {isClosed(project) ? null : (
                <Button size="sm" onPress={() => setOpen("edit")}>
                  Edit project
                </Button>
              )}
              {next ? (
                <Button size="sm" variant="primary" onPress={() => setOpen(next)}>
                  {stepLabel(next)}
                </Button>
              ) : null}
              {others.length > 0 ? (
                <MenuTrigger
                  aria-label="Other changes of status"
                  onAction={(key) => setOpen(key as StatusStep)}
                  trigger={
                    <IconButton
                      icon={Ellipsis}
                      label="Other changes of status"
                      variant="ghost"
                      size="sm"
                    />
                  }
                >
                  {others.map((step) => (
                    <MenuItem key={step} id={step}>
                      {`${stepLabel(step)}…`}
                    </MenuItem>
                  ))}
                </MenuTrigger>
              ) : null}
            </span>
          ) : null
        }
      >
        <Progress project={project} />
      </ObjectPageSection>

      <ObjectPageSection title="Members">
        {project.members.length === 0 ? (
          <p className="quiet">
            Nobody yet. People join when they get an allocation or a task, or are chosen
            here.
          </p>
        ) : (
          <ul className="people">
            {project.members.map(({ fullName, publicId: personId }, index) => (
              <li key={personId ?? index} className="name">
                <Avatar name={fullName} size="sm" decorative />
                {personId ? (
                  <TextLink variant="standalone" href={`/m/${personId}`}>
                    {fullName}
                  </TextLink>
                ) : (
                  fullName
                )}
              </li>
            ))}
          </ul>
        )}
      </ObjectPageSection>

      {open === "edit" ? (
        <EditProjectDialog project={project} onClose={() => setOpen(null)} />
      ) : open ? (
        <StatusDialog project={project} step={open} onClose={() => setOpen(null)} />
      ) : null}
    </ObjectPage>
  );
}

const usualSteps = (["tentative", "confirmed", "active", "completed"] as const).map(
  (id) => ({ id, label: projectStatuses[id].label }),
);

function Progress({ project }: { project: Project }) {
  const { status, statusReason, probability } = project;
  const reason = statusReason ? ` Reason: ${statusReason}` : "";
  return (
    <div className="stack">
      {status === "cancelled" ? null : (
        <StatusStepper
          aria-label="Project status"
          steps={usualSteps}
          currentStep={status === "on_hold" ? "active" : status}
        />
      )}
      {status === "tentative" ? (
        <p className="quiet">
          {`This work may come${probability === null ? "" : `, with a probability of ${probability}%`}. Its allocations do not count as committed yet.`}
        </p>
      ) : null}
      {status === "on_hold" ? (
        <InlineAlert
          tone="warning"
          title="On hold"
          description={`Work on this project is paused.${reason}`}
        />
      ) : null}
      {status === "cancelled" ? (
        <InlineAlert
          title="Cancelled"
          description={`This project does not go on.${reason}`}
        />
      ) : null}
      {status === "active" && statusReason ? (
        <p className="quiet">{`Reopened.${reason}`}</p>
      ) : null}
    </div>
  );
}

function Properties({ project }: { project: Project }) {
  const { client, defaultRevisionAllowance: rounds } = project;
  return (
    <PanelSection title="Properties">
      <PropertyList aria-label="Properties">
        <PropertyRow label="Client">
          {client?.publicId ? (
            <TextLink variant="standalone" href={`/c/${client.publicId}`}>
              {client.name}
            </TextLink>
          ) : (
            (client?.name ?? "Internal")
          )}
        </PropertyRow>
        <PropertyRow label="Start date" value={dayText(project.startDate)} />
        <PropertyRow label="End date" value={dayText(project.endDate)} />
        {project.probability === null ? null : (
          <PropertyRow label="Probability" value={`${project.probability}%`} />
        )}
        <PropertyRow label="Billing" value={billingModelText(project.billingModel)} />
        <PropertyRow label="Currency" value={project.currency} />
        <PropertyRow label="Time zone" value={project.timeZone.replaceAll("_", " ")} />
        <PropertyRow
          label="Rounds of changes"
          value={rounds === null ? "Not counted" : String(rounds)}
        />
      </PropertyList>
    </PanelSection>
  );
}

const membersText = ({ members }: Project) =>
  members.length === 1 ? "1 person" : `${members.length} people`;

/** Who may see and work on the project; a change of the choice is saved at once. */
function Members({ project }: { project: Project }) {
  const everybody = useApiList(people.people, { status: "active" }).filter(
    (person) => "id" in person,
  );
  const add = useCommand(delivery.addProjectMember);
  const remove = useCommand(delivery.removeProjectMember);
  const [error, setError] = useState<string | null>(null);
  const current = project.members.flatMap(({ id }) => id ?? []);

  async function change(chosen: ReadonlySet<string>): Promise<void> {
    setError(null);
    const projectId = project.id;
    try {
      await Promise.all([
        ...[...chosen]
          .filter((personId) => !current.includes(personId))
          .map((personId) => add({ projectId, personId })),
        ...current
          .filter((personId) => !chosen.has(personId))
          .map((personId) => remove({ projectId, personId })),
      ]);
    } catch (caught) {
      setError(messageOf(caught));
    }
  }

  return (
    <>
      <PropertyRow
        label="Members"
        value={membersText(project)}
        selectionMode="multiple"
        options={everybody.map(({ id, fullName }) => ({ id, label: fullName }))}
        selectedKeys={new Set(current)}
        onSelectionChange={(keys) => void change(keys)}
      />
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
    </>
  );
}
