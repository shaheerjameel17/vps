import { people, staffing } from "@vps/contracts";
import { daysText, shiftDay } from "@vps/api-client/format";
import { useActiveMembership, useApiQuery } from "@vps/api-client/react";
import {
  EmptyState,
  formatDuration,
  ObjectPageSection,
  Timeline,
  Users,
  type TimelineRow,
} from "@vps/ui";
import { useDeferredValue, useState } from "react";
import { ChangeAllocationDialog, type Booking } from "./ChangeAllocationDialog";
import { WeeksNavigation } from "./parts";
import { day, effortText, isTentative, type PersonDetails } from "./text";

const windowDays = 12 * 7;

/** Twelve weeks of a person's work, with the days they are away. */
export function PersonAllocations({ person }: { person: PersonDetails }) {
  const { publicId, today } = person;
  const [start, setStart] = useState(today);
  const shown = useDeferredValue(start);
  const window = { startDate: shown, endDate: shiftDay(shown, windowDays - 1) };
  const { items, over } = useApiQuery(staffing.allocations, { publicId, ...window });
  const { days } = useApiQuery(people.capacity, { publicId, ...window });
  const { capabilities } = useActiveMembership();
  const mayChange = capabilities.includes("staffing.allocation.manage");
  const [booking, setBooking] = useState<Booking | null>(null);

  const rows = new Map<
    string,
    TimelineRow & { bars: NonNullable<TimelineRow["bars"]> }
  >();
  for (const allocation of items) {
    const { project, overallocationAck } = allocation;
    rows.set(project.id, {
      id: project.id,
      label: project.name,
      description: project.code,
      bars: [
        ...(rows.get(project.id)?.bars ?? []),
        {
          id: allocation.id,
          label: effortText(allocation),
          startDate: day(allocation.startDate),
          endDate: day(allocation.endDate),
          kind: isTentative(project) ? "tentative" : "committed",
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
  const overRow: TimelineRow = {
    id: "over",
    label: "Over capacity",
    bars: over.map(({ startDate, endDate, excess, isAcknowledged }) => ({
      id: `over:${startDate}`,
      label: `${formatDuration(excess)} over`,
      startDate: day(startDate),
      endDate: day(endDate),
      kind: "over",
      isAcknowledged,
    })),
  };
  const capacity = days.reduce((sum, entry) => sum + entry.capacity, 0);

  function change(key: string): void {
    const allocation = items.find(({ id }) => id === key);
    if (allocation) setBooking({ ...allocation, person });
  }

  return (
    <ObjectPageSection title="Allocations">
      <div className="stack">
        <div className="bar">
          <span className="quiet">
            {`${formatDuration(capacity)} of working time in these weeks`}
          </span>
          <WeeksNavigation
            text={daysText(window.startDate, window.endDate)}
            onMove={(step) => setStart((now) => shiftDay(now, step * windowDays))}
          />
        </div>
        {rows.size === 0 ? (
          <EmptyState
            size="inline"
            icon={Users}
            title="No work in these weeks"
            description="Allocations to projects show here."
          />
        ) : (
          <Timeline
            aria-label="Allocations"
            rowLabel="Project"
            scale="month"
            startDate={day(window.startDate)}
            endDate={day(window.endDate)}
            rows={[...rows.values(), ...(over.length > 0 ? [overRow] : [])]}
            closedDays={days
              .filter((entry) => entry.pattern > 0 && entry.capacity === 0)
              .map((entry) => ({
                date: day(entry.date),
                label: entry.holiday > 0 ? "Holiday" : "Time off",
              }))}
            isPending={shown !== start}
            {...(mayChange ? { onAction: change } : {})}
          />
        )}
      </div>
      {booking ? (
        <ChangeAllocationDialog
          booking={booking}
          today={today}
          onClose={() => setBooking(null)}
        />
      ) : null}
    </ObjectPageSection>
  );
}
