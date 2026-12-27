import { people, tenancy } from "@vps/contracts";
import { dayText, daysText } from "@vps/api-client/format";
import {
  messageOf,
  useActiveMembership,
  useApiQuery,
  useCommand,
  useSeesColleagues,
} from "@vps/api-client/react";
import {
  Button,
  InlineAlert,
  ObjectPage,
  ObjectPageSection,
  PanelSection,
  PanelStack,
  PropertyList,
  PropertyRow,
  StatusCell,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  formatDuration,
} from "@vps/ui";
import { useState } from "react";
import { PersonAllocations } from "./PersonAllocations";
import {
  AssignCalendarDialog,
  LastDayDialog,
  PatternDialog,
  TimeOffDialog,
} from "./personDialogs";
import { day, patternText, timeOffStatuses, type PersonDetails } from "./text";

type DialogName = "pattern" | "calendar" | "time-off" | "last-day";

/** One person, at `/m/{public id}`: when they work and what they do (PRD-008 §4 and §7). */
export function PersonPage({ publicId }: { publicId: string }) {
  const person = useApiQuery(people.person, { publicId });
  const { capabilities, personPublicId } = useActiveMembership();
  const isSelf = personPublicId === publicId;
  // A Member changes only their own name; the rest of a profile is for a wider role.
  const mayEdit = useSeesColleagues();
  const [open, setOpen] = useState<DialogName | null>(null);
  const close = () => setOpen(null);
  const { error, run } = useRun();
  const update = useCommand(tenancy.updatePerson);
  const canEnd =
    capabilities.includes("tenancy.members.manage") && !isSelf && !person.endDate;

  return (
    <ObjectPage
      title={person.fullName}
      {...(mayEdit || isSelf
        ? {
            onTitleChange: (fullName: string) =>
              void run(() => update({ personId: person.id, fullName })),
            editTitleLabel: "Edit name",
          }
        : {})}
      titleMeta={
        <StatusLabel tone={person.status === "active" ? "success" : "neutral"}>
          {person.status === "active" ? "Active" : "Inactive"}
        </StatusLabel>
      }
      panel={
        <PanelStack>
          <Properties person={person} mayEdit={mayEdit} run={run} />
          <PanelSection
            title="Working time"
            {...(mayEdit
              ? {
                  add: {
                    label: "New working pattern",
                    onAction: () => setOpen("pattern"),
                  },
                }
              : {})}
          >
            <Patterns person={person} />
          </PanelSection>
          <PanelSection
            title="Holidays"
            {...(mayEdit
              ? { add: { label: "Give a calendar", onAction: () => setOpen("calendar") } }
              : {})}
          >
            {person.holidayCalendars.length === 0 ? (
              <p className="quiet">No holiday calendar.</p>
            ) : (
              <PropertyList aria-label="Holiday calendars">
                {person.holidayCalendars.map(({ id, name, effectiveFrom }) => (
                  <PropertyRow
                    key={`${id} ${effectiveFrom}`}
                    label={`From ${dayText(effectiveFrom)}`}
                    value={name}
                  />
                ))}
              </PropertyList>
            )}
          </PanelSection>
          {canEnd ? (
            <div>
              <Button size="sm" onPress={() => setOpen("last-day")}>
                Record last day…
              </Button>
            </div>
          ) : null}
        </PanelStack>
      }
    >
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      <PersonAllocations person={person} />
      <ObjectPageSection
        title="Time off"
        actions={
          isSelf ? (
            <Button size="sm" onPress={() => setOpen("time-off")}>
              Request time off
            </Button>
          ) : null
        }
      >
        <TimeOff person={person} isSelf={isSelf} run={run} />
      </ObjectPageSection>

      {open === "pattern" ? <PatternDialog person={person} onClose={close} /> : null}
      {open === "calendar" ? (
        <AssignCalendarDialog person={person} onClose={close} />
      ) : null}
      {open === "time-off" ? <TimeOffDialog onClose={close} /> : null}
      {open === "last-day" ? <LastDayDialog person={person} onClose={close} /> : null}
    </ObjectPage>
  );
}

type Run = (work: () => Promise<unknown>) => Promise<void>;

/** Runs a change that has no form of its own, and keeps what the server refused. */
function useRun(): { error: string | null; run: Run } {
  const [error, setError] = useState<string | null>(null);
  return {
    error,
    run: async (work) => {
      setError(null);
      try {
        await work();
      } catch (caught) {
        setError(messageOf(caught));
      }
    },
  };
}

const employment = [
  { id: "employee", label: "Employee" },
  { id: "contractor", label: "Contractor" },
];

function Properties({
  person,
  mayEdit,
  run,
}: {
  person: PersonDetails;
  mayEdit: boolean;
  run: Run;
}) {
  const update = useCommand(tenancy.updatePerson);
  const { id: personId, startDate, endDate } = person;
  return (
    <PanelSection title="Properties">
      <PropertyList aria-label="Properties">
        {mayEdit ? (
          <RoleRow person={person} run={run} />
        ) : (
          <PropertyRow label="Role" value={person.primaryRole?.name} />
        )}
        <PropertyRow label="Work email">
          {person.workEmail ? <span className="written">{person.workEmail}</span> : null}
        </PropertyRow>
        <PropertyRow
          label="Employment"
          value={employment.find(({ id }) => id === person.employmentType)?.label}
          {...(mayEdit
            ? {
                options: employment,
                selectedKey: person.employmentType,
                onSelectionChange: (key: string) =>
                  void run(() =>
                    update({
                      personId,
                      employmentType: key as PersonDetails["employmentType"],
                    }),
                  ),
              }
            : {})}
        />
        {mayEdit ? (
          <PropertyRow
            label="Start date"
            {...(startDate ? { value: dayText(startDate) } : {})}
            calendar={{
              value: startDate ? day(startDate) : null,
              clearLabel: "Clear date",
              onChange: (date) => void run(() => update({ personId, startDate: date })),
            }}
          />
        ) : (
          <PropertyRow
            label="Start date"
            {...(startDate ? { value: dayText(startDate) } : {})}
          />
        )}
        {endDate ? <PropertyRow label="Last day" value={dayText(endDate)} /> : null}
      </PropertyList>
    </PanelSection>
  );
}

function RoleRow({ person, run }: { person: PersonDetails; run: Run }) {
  const { items } = useApiQuery(people.roles, {});
  const setRole = useCommand(people.setPrimaryRole);
  return (
    <PropertyRow
      label="Role"
      value={person.primaryRole?.name}
      options={[
        { id: "none", label: "None" },
        ...items.map(({ id, name }) => ({ id, label: name })),
      ]}
      selectedKey={person.primaryRole?.id ?? "none"}
      onSelectionChange={(key) =>
        void run(() =>
          setRole({ personId: person.id, roleId: key === "none" ? null : key }),
        )
      }
    />
  );
}

function Patterns({ person }: { person: PersonDetails }) {
  if (person.workingPatterns.length === 0) {
    return <p className="quiet">The standard week of the organization.</p>;
  }
  return (
    <PropertyList aria-label="Working patterns">
      {person.workingPatterns.map(({ id, effectiveFrom, minutes }) => (
        <PropertyRow
          key={id}
          label={`From ${dayText(effectiveFrom)}`}
          value={patternText(minutes)}
        />
      ))}
    </PropertyList>
  );
}

function TimeOff({
  person,
  isSelf,
  run,
}: {
  person: PersonDetails;
  isSelf: boolean;
  run: Run;
}) {
  const mayApprove = useActiveMembership().capabilities.includes(
    "people.timeoff.approve",
  );
  const approve = useCommand(people.approveTimeOff);
  const cancel = useCommand(people.cancelTimeOff);
  if (person.timeOff.length === 0) return <p className="quiet">No time off.</p>;
  return (
    <Table aria-label="Time off">
      <TableHeader>
        <TableColumn isRowHeader defaultWidth="1fr" minWidth={180}>
          Dates
        </TableColumn>
        <TableColumn defaultWidth={120}>Each day</TableColumn>
        <TableColumn defaultWidth={190}>Status</TableColumn>
        <TableColumn defaultWidth={180} align="end">
          Actions
        </TableColumn>
      </TableHeader>
      <TableBody>
        {person.timeOff.map(({ id: timeOffId, version, status, ...entry }) => {
          const dates = daysText(entry.startDate, entry.endDate);
          const { label, tone } = timeOffStatuses[status];
          const isPending = status === "pending";
          const mayCancel = status !== "cancelled" && (isSelf || mayApprove);
          return (
            <TableRow key={timeOffId} id={timeOffId} textValue={dates}>
              <TableCell>{dates}</TableCell>
              <TextCell>
                {entry.minutesPerDay === null
                  ? "Whole day"
                  : formatDuration(entry.minutesPerDay)}
              </TextCell>
              <StatusCell tone={tone}>{label}</StatusCell>
              <TableCell align="end">
                <span className="admin-actions admin-actions--end">
                  {isPending && mayApprove ? (
                    <Button
                      size="sm"
                      aria-label={`Approve ${dates}`}
                      onPress={() => void run(() => approve({ timeOffId, version }))}
                    >
                      Approve
                    </Button>
                  ) : null}
                  {mayCancel ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${isPending && !isSelf ? "Decline" : "Withdraw"} ${dates}`}
                      onPress={() => void run(() => cancel({ timeOffId, version }))}
                    >
                      {isPending && !isSelf ? "Decline" : "Withdraw"}
                    </Button>
                  ) : null}
                </span>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
