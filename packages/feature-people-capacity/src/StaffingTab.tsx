import { delivery, staffing } from "@vps/contracts";
import type { QueryResult } from "@vps/api-client";
import { daysText } from "@vps/api-client/format";
import { useActiveMembership, useApiQuery, useCommand } from "@vps/api-client/react";
import {
  Avatar,
  Button,
  ConfirmDialog,
  DurationCell,
  Ellipsis,
  EmptyState,
  formatDuration,
  IconButton,
  MenuItem,
  MenuTrigger,
  PriorityCell,
  ProgressBar,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  Timeline,
  Trash2,
  Users,
  type TimelineRow,
} from "@vps/ui";
import { useState } from "react";
import { AllocateDialog, type AllocateRequest } from "./AllocateDialog";
import { ChangeAllocationDialog, type Booking } from "./ChangeAllocationDialog";
import { NeedDialog } from "./NeedDialog";
import { day, effortText, isTentative, type StaffingDetails } from "./text";

type Need = StaffingDetails["needs"][number];
type ProjectDetails = QueryResult<typeof delivery.project>;
type Open =
  | { kind: "need"; need?: Need }
  | { kind: "withdraw"; need: Need }
  | { kind: "allocate"; request: AllocateRequest }
  | { kind: "change"; booking: Booking };

/** The days of a project that can still be planned; all of them if it is over. */
const fromToday = ({ today, startDate, endDate }: ProjectDetails) =>
  startDate < today && today <= endDate ? today : startDate;

/** Whom a project needs, who fills that, and what is still open (DOM-007 §6). */
export function StaffingTab({ publicId }: { publicId: string }) {
  const project = useApiQuery(delivery.project, { publicId });
  const { needs, allocations } = useApiQuery(staffing.projectStaffing, { publicId });
  const { capabilities } = useActiveMembership();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  const isClosed = project.status === "completed" || project.status === "cancelled";
  const mayPlan = capabilities.includes("staffing.demand.manage") && !isClosed;
  const mayAllocate = capabilities.includes("staffing.allocation.manage") && !isClosed;
  const allocateFor = (need: Need) =>
    setOpen({
      kind: "allocate",
      request: {
        projectId: project.id,
        needId: need.id,
        startDate: need.unfilledFrom ?? need.startDate,
        endDate: need.unfilledTo ?? need.endDate,
      },
    });

  function act(key: string): void {
    const need = needs.find(({ id }) => id === key);
    const allocation = allocations.find(({ id }) => id === key);
    if (need) allocateFor(need);
    else if (allocation) setOpen({ kind: "change", booking: { ...allocation, project } });
  }

  const kind = isTentative(project) ? "tentative" : "committed";
  const people = new Map<
    string,
    TimelineRow & { bars: NonNullable<TimelineRow["bars"]> }
  >();
  for (const allocation of allocations) {
    const { person, role, overallocationAck } = allocation;
    const row = people.get(person.id);
    people.set(person.id, {
      id: person.id,
      label: person.fullName,
      ...(role ? { description: role.name } : {}),
      leading: <Avatar name={person.fullName} size="sm" decorative />,
      bars: [
        ...(row?.bars ?? []),
        {
          id: allocation.id,
          label: effortText(allocation),
          startDate: day(allocation.startDate),
          endDate: day(allocation.endDate),
          kind,
          isAcknowledged: overallocationAck !== null,
          details: [
            { label: "Time", value: formatDuration(allocation.minutes) },
            ...(overallocationAck
              ? [{ label: "Overbooked because", value: overallocationAck.reason }]
              : []),
          ],
        },
      ],
    });
  }
  const unfilled = needs.flatMap((need): TimelineRow[] =>
    need.unfilledFrom && need.unfilledTo
      ? [
          {
            id: `need:${need.id}`,
            label: need.role.name,
            description: `${formatDuration(need.unfilled)} open`,
            bars: [
              {
                id: need.id,
                label: `${formatDuration(need.unfilled)} open`,
                startDate: day(need.unfilledFrom),
                endDate: day(need.unfilledTo),
                kind: "unfilled",
              },
            ],
          },
        ]
      : [],
  );
  const groups = [
    { id: "people", label: "People", rows: [...people.values()] },
    { id: "unfilled", label: "Unfilled", rows: unfilled },
  ].filter(({ rows }) => rows.length > 0);

  const buttons = (
    <div className="admin-actions">
      {mayPlan ? (
        <Button onPress={() => setOpen({ kind: "need" })}>New staffing need</Button>
      ) : null}
      {mayAllocate ? (
        <Button
          variant="primary"
          onPress={() =>
            setOpen({
              kind: "allocate",
              request: {
                projectId: project.id,
                startDate: fromToday(project),
                endDate: project.endDate,
              },
            })
          }
        >
          Allocate
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="admin-page">
      <div className="admin-top">
        <h1 className="admin-title">{`Staffing of ${project.name}`}</h1>
        {buttons}
      </div>

      <section className="stack" aria-label="Who works when">
        <h2 className="section-title">Who works when</h2>
        {groups.length === 0 ? (
          <EmptyState
            size="inline"
            icon={Users}
            title="Nobody is booked yet"
            description="Say which roles this project needs, then allocate people."
          />
        ) : (
          <Timeline
            aria-label="Staffing"
            rowLabel="Person or need"
            startDate={day(project.startDate)}
            endDate={day(project.endDate)}
            scale="month"
            groups={groups}
            {...(mayAllocate ? { onAction: act } : {})}
          />
        )}
      </section>

      <section className="stack" aria-label="Staffing needs">
        <h2 className="section-title">Staffing needs</h2>
        {needs.length === 0 ? (
          <p className="quiet">No staffing needs.</p>
        ) : (
          <Table aria-label="Staffing needs">
            <TableHeader>
              <TableColumn isRowHeader defaultWidth="1fr" minWidth={160}>
                Role
              </TableColumn>
              <TableColumn defaultWidth={220}>Dates</TableColumn>
              <TableColumn defaultWidth={120}>Amount</TableColumn>
              <TableColumn defaultWidth={104}>Priority</TableColumn>
              <TableColumn defaultWidth={160}>Filled</TableColumn>
              <TableColumn defaultWidth={104} align="end">
                Unfilled
              </TableColumn>
              <TableColumn defaultWidth={150} align="end">
                Actions
              </TableColumn>
            </TableHeader>
            <TableBody>
              {needs.map((need) => {
                const name = `${need.role.name}, ${daysText(need.startDate, need.endDate)}`;
                return (
                  <TableRow key={need.id} id={need.id} textValue={name}>
                    <TableCell>{need.role.name}</TableCell>
                    <TextCell>{daysText(need.startDate, need.endDate)}</TextCell>
                    <TextCell>{effortText(need)}</TextCell>
                    <PriorityCell priority={need.priority} />
                    <TableCell>
                      <ProgressBar
                        aria-label={`Filled, ${name}`}
                        value={
                          need.demand > 0
                            ? Math.round((need.covered / need.demand) * 100)
                            : 0
                        }
                      />
                    </TableCell>
                    <DurationCell minutes={need.unfilled} />
                    <TableCell align="end">
                      <span className="admin-actions admin-actions--end">
                        {mayAllocate && need.unfilled > 0 ? (
                          <Button
                            size="sm"
                            aria-label={`Allocate for ${name}`}
                            onPress={() => allocateFor(need)}
                          >
                            Allocate
                          </Button>
                        ) : null}
                        {mayPlan ? (
                          <NeedMenu
                            name={name}
                            onChoose={(choice) => setOpen({ kind: choice, need })}
                          />
                        ) : null}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </section>

      {open?.kind === "need" ? (
        <NeedDialog
          project={{ ...project, startDate: fromToday(project) }}
          {...(open.need ? { need: open.need } : {})}
          onClose={close}
        />
      ) : null}
      {open?.kind === "withdraw" ? (
        <WithdrawDialog need={open.need} onClose={close} />
      ) : null}
      {open?.kind === "allocate" ? (
        <AllocateDialog request={open.request} onClose={close} />
      ) : null}
      {open?.kind === "change" ? (
        <ChangeAllocationDialog
          booking={open.booking}
          today={project.today}
          onClose={close}
        />
      ) : null}
    </div>
  );
}

function NeedMenu({
  name,
  onChoose,
}: {
  name: string;
  onChoose: (choice: "need" | "withdraw") => void;
}) {
  return (
    <MenuTrigger
      aria-label={`Actions for ${name}`}
      onAction={(key) => onChoose(key as "need" | "withdraw")}
      trigger={
        <IconButton
          icon={Ellipsis}
          label={`Actions for ${name}`}
          variant="ghost"
          size="sm"
        />
      }
    >
      <MenuItem id="need">Change…</MenuItem>
      <MenuItem id="withdraw" isDanger icon={Trash2}>
        Withdraw…
      </MenuItem>
    </MenuTrigger>
  );
}

function WithdrawDialog({ need, onClose }: { need: Need; onClose: () => void }) {
  const withdraw = useCommand(staffing.cancelStaffingDemand);
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title={`Withdraw the need for ${need.role.name}?`}
      description="The project no longer asks for it. People who are allocated stay allocated."
      actionLabel="Withdraw need"
      onAction={() => withdraw({ staffingDemandId: need.id, version: need.version })}
    />
  );
}
