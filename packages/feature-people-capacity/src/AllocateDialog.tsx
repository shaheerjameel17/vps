import { delivery, people, staffing } from "@vps/contracts";
import { newId, type QueryResult } from "@vps/api-client";
import { daysText } from "@vps/api-client/format";
import {
  messageOf,
  useActiveMembership,
  useApiList,
  useApiLookup,
  useCommand,
} from "@vps/api-client/react";
import {
  Button,
  color,
  Combobox,
  DateRangePicker,
  DayLoadStrip,
  Dialog,
  InlineAlert,
  Select,
  TextArea,
  type LabelChipColor,
} from "@vps/ui";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { EffortFields } from "./EffortFields";
import {
  closedReasons,
  day,
  effortText,
  isTentative,
  overText,
  type Effort,
  type EffortMode,
} from "./text";

/** What the dialog starts with. */
export type AllocateRequest = {
  personId?: string;
  projectId?: string;
  needId?: string;
  startDate?: string;
  endDate?: string;
};

/** Reserves a person's time for a project, and says first what that does to their days. */
export function AllocateDialog(props: { request: AllocateRequest; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <NewAllocation {...props} />
    </Suspense>
  );
}

function NewAllocation({
  request,
  onClose,
}: {
  request: AllocateRequest;
  onClose: () => void;
}) {
  const [allocationId] = useState(newId);
  const [personId, setPersonId] = useState(request.personId ?? null);
  const [projectId, setProjectId] = useState(request.projectId ?? null);
  const [needId, setNeedId] = useState(request.needId ?? null);
  const colleagues = useApiList(people.people, { status: "active" }).filter(
    (person) => "id" in person,
  );
  const projects = useApiList(delivery.projects, { category: "open", sort: "code" });
  const project = projects.find(({ id }) => id === projectId) ?? null;
  const staffingOf = useApiLookup(
    staffing.projectStaffing,
    project ? { publicId: project.publicId } : null,
  );
  const needs = project ? (staffingOf.data?.needs ?? []) : [];
  const allocate = useCommand(staffing.allocateResource);

  return (
    <EffortDialog
      title="Allocate"
      action="Allocate"
      personId={personId}
      project={project}
      initial={{
        startDate: request.startDate,
        endDate: request.endDate ?? request.startDate,
        mode: "percent",
        value: null,
      }}
      save={async (effort, overallocationAck) => {
        if (!personId || !projectId) return;
        await allocate({
          allocationId,
          personId,
          projectId,
          staffingDemandId: needId,
          ...effort,
          ...(overallocationAck ? { overallocationAck } : {}),
        });
      }}
      onClose={onClose}
    >
      <Combobox
        label="Person"
        items={colleagues.map(({ id, fullName }) => ({
          id,
          label: fullName,
          variant: "person" as const,
        }))}
        defaultSelectedKey={personId}
        onSelectionChange={setPersonId}
      />
      <Combobox
        label="Project"
        items={projects.map(({ id, code, name }) => ({
          id,
          label: `${code} · ${name}`,
          variant: "project" as const,
        }))}
        defaultSelectedKey={projectId}
        onSelectionChange={(key) => {
          if (key === projectId) return;
          setProjectId(key);
          setNeedId(null);
        }}
      />
      {needs.length > 0 ? (
        <Select
          label="For the staffing need"
          options={[
            { id: "none", label: "None" },
            ...needs.map((need) => ({
              id: need.id,
              label: `${need.role.name}, ${daysText(need.startDate, need.endDate)}, ${effortText(need)}`,
            })),
          ]}
          selectedKey={needId ?? "none"}
          onSelectionChange={(key) => setNeedId(key === "none" ? null : key)}
        />
      ) : null}
    </EffortDialog>
  );
}

type Draft = Partial<Pick<Effort, "startDate" | "endDate">> & {
  mode: EffortMode;
  value: number | null;
};

/**
 * Dates and an amount for a person on a project. The server says what they would do to each
 * day; more work than time needs a reason, from somebody who may do that (DOM-007 §7).
 */
export function EffortDialog({
  title,
  description,
  action,
  personId,
  project,
  allocationId,
  initial,
  save,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  action: string;
  personId: string | null;
  project: { id: string; code: string; status: string } | null;
  /** The allocation that changes, which does not count beside itself. */
  allocationId?: string;
  initial: { [Name in keyof Draft]: Draft[Name] | undefined } & Pick<
    Draft,
    "mode" | "value"
  >;
  save: (effort: Effort, acknowledgement?: { reason: string }) => Promise<unknown>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { capabilities } = useActiveMembership();
  const [draft, setDraft] = useState(initial);
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setSaving] = useState(false);
  const change = (patch: Partial<typeof draft>) => {
    setError(null);
    setDraft((now) => ({ ...now, ...patch }));
  };

  const { startDate, endDate, mode, value } = draft;
  const effort =
    startDate && endDate && value ? { startDate, endDate, mode, value } : null;
  const question =
    effort && personId && project
      ? {
          personId,
          projectId: project.id,
          ...(allocationId ? { allocationId } : {}),
          ...effort,
        }
      : null;
  const { settled, isSettled } = useSettled(question);
  const preview = useApiLookup(staffing.allocationPreview, question ? settled : null);
  const answer = preview.error ? undefined : preview.data;
  const isKnown = answer !== undefined && isSettled && !preview.isPending;

  const over = answer ? overText(answer.days, answer.conflicts) : [];
  const isOver = over.length > 0;
  const needsReason = isOver && answer?.policy !== "warn";
  const mayOverbook =
    capabilities.includes("staffing.overallocate") &&
    answer?.policy === "require_acknowledgement";
  const hasNoTime = answer?.days.every(({ capacity }) => capacity === 0) ?? false;

  async function submit(acknowledgement?: { reason: string }): Promise<void> {
    if (!effort) return;
    setError(null);
    setSaving(true);
    try {
      await save(effort, acknowledgement);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
      setSaving(false);
    }
  }

  return (
    <Dialog
      isOpen
      size="lg"
      onOpenChange={onClose}
      title={title}
      {...(description ? { description } : {})}
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          {needsReason && mayOverbook && reason === null ? (
            <Button isDisabled={!isKnown} onPress={() => setReason("")}>
              {`${action} anyway`}
            </Button>
          ) : null}
          {needsReason && mayOverbook && reason !== null ? (
            <Button
              variant="primary"
              isDisabled={!isKnown || !reason.trim()}
              isPending={isSaving}
              onPress={() => void submit({ reason: reason.trim() })}
            >
              {`${action} and acknowledge`}
            </Button>
          ) : (
            <Button
              variant="primary"
              isDisabled={!isKnown || needsReason || hasNoTime}
              isPending={isSaving}
              onPress={() => void submit()}
            >
              {action}
            </Button>
          )}
        </>
      }
    >
      <div className="admin-form">
        {children}
        <EffortFields
          mode={mode}
          value={value}
          percentLabel="Percent of their working time"
          onValueChange={(next) => change({ value: next })}
          onModeChange={(next) =>
            // The same amount said in the other way, if the server could say it.
            change({ mode: next, value: isKnown ? answer.amounts[next] : null })
          }
        />
        {isKnown ? (
          <p className="quiet">
            {(["percent", "minutes_per_day", "total_minutes"] as const)
              .flatMap((each) => {
                const amount = answer.amounts[each];
                return amount === null ? [] : [effortText({ mode: each, value: amount })];
              })
              .join(" · ")}
          </p>
        ) : null}
        <DateRangePicker
          label="Dates"
          defaultValue={
            startDate && endDate ? { start: day(startDate), end: day(endDate) } : null
          }
          onChange={(range) => change({ startDate: range?.start, endDate: range?.end })}
        />

        {question && preview.error ? (
          <InlineAlert
            tone="danger"
            raisedBy="action"
            description={messageOf(preview.error)}
          />
        ) : null}
        {answer ? <Days answer={answer} project={project} /> : null}
        {hasNoTime ? (
          <InlineAlert
            tone="warning"
            raisedBy="action"
            title="There is no working time in these dates"
          />
        ) : null}
        {answer && project && isTentative(project) ? (
          <InlineAlert
            title="This project is tentative"
            description="It does not count as committed work until the project is confirmed."
          />
        ) : null}
        {isOver ? (
          <InlineAlert
            tone="danger"
            raisedBy="action"
            title="More work than time"
            description={
              <ul className="plain-list">
                {over.slice(0, 6).map((line) => (
                  <li key={line}>{line}</li>
                ))}
                {over.length > 6 ? <li>{`And ${over.length - 6} more.`}</li> : null}
              </ul>
            }
          />
        ) : null}
        {needsReason && !mayOverbook ? (
          <p className="quiet">Choose less, other dates or another person.</p>
        ) : null}
        {needsReason && mayOverbook && reason !== null ? (
          // The question is at the end of a long form, so it comes to the person.
          <div ref={showQuestion}>
            <TextArea
              label="Why is this all right?"
              description="The reason is kept with the allocation."
              value={reason}
              onChange={setReason}
            />
          </div>
        ) : null}
        {!isOver && answer && answer.tentativeOver.length > 0 ? (
          <p className="quiet">
            {`If all tentative work came through, ${answer.tentativeOver.length} days would be over.`}
          </p>
        ) : null}
        {error ? (
          <InlineAlert tone="danger" raisedBy="action" description={error} />
        ) : null}
        {question ? null : (
          <p className="quiet">
            Fill in everything above to see what it does to their days.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function showQuestion(question: HTMLElement | null): void {
  question?.querySelector("textarea")?.focus();
  question?.scrollIntoView({ block: "end" });
}

/** As many days as fit the dialog, from the first one that is over. */
const shownDays = 14;
const projectColors = Object.keys(color.data.cat) as LabelChipColor[];

function Days({
  answer,
  project,
}: {
  answer: QueryResult<typeof staffing.allocationPreview>;
  project: { id: string; code: string } | null;
}) {
  const over = answer.days.findIndex(({ date }) => date === answer.conflicts[0]?.date);
  const last = Math.max(answer.days.length - shownDays, 0);
  const from = Math.min(Math.max(over - 2, 0), last);
  const days = answer.days.slice(from, from + shownDays);
  const [first, end] = [days[0], days.at(-1)];
  if (!first || !end) return null;
  const others = answer.projects.filter(({ id }) =>
    days.some(({ minutes }) => (minutes[id] ?? 0) > 0),
  );
  const range = daysText(first.date, end.date);
  return (
    <div className="stack stack--tight">
      <DayLoadStrip
        aria-label={`Work on each day, ${range}`}
        days={days.map(({ date, capacity, closed, minutes }) => ({
          date: day(date),
          capacityMinutes: capacity,
          minutes,
          ...(closed ? { closedLabel: closedReasons[closed] } : {}),
        }))}
        projects={[
          ...others.map(({ id, code }, index) => ({
            id,
            name: code,
            color: projectColors[index % projectColors.length] ?? "neutral",
          })),
          { id: "new", name: project?.code ?? "", isNew: true },
        ]}
      />
      {days.length < answer.days.length ? (
        <p className="quiet">{`Shown: ${range}, of ${answer.days.length} days.`}</p>
      ) : null}
    </div>
  );
}

/** The value once it has been the same for a moment, so that typing does not ask every time. */
function useSettled<Value>(value: Value): { settled: Value; isSettled: boolean } {
  const text = JSON.stringify(value);
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return { settled: JSON.parse(settled) as Value, isSettled: settled === text };
}
