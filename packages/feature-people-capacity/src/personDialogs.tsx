import { people, tenancy } from "@vps/contracts";
import { newId } from "@vps/api-client";
import { daysText } from "@vps/api-client/format";
import { useApiLookup, useCommand, useForm } from "@vps/api-client/react";
import {
  Button,
  DatePicker,
  DateRangePicker,
  Dialog,
  DurationField,
  FormDialog,
  InlineAlert,
  Select,
  TextLink,
} from "@vps/ui";
import { useState } from "react";
import { day, type PersonDetails } from "./text";

type Props = { person: PersonDetails; onClose: () => void };

const weekDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const standardWeek = [480, 480, 480, 480, 480, 0, 0];

/** The time a person works on each weekday, from a date on (DOM-006 §4). */
export function PatternDialog({ person, onClose }: Props) {
  const [workingPatternId] = useState(newId);
  const latest = person.workingPatterns.toSorted((a, b) =>
    b.effectiveFrom.localeCompare(a.effectiveFrom),
  )[0];
  const create = useCommand(people.createWorkingPattern);
  const form = useForm({
    schema: people.createWorkingPattern.input,
    read: (values) => ({
      workingPatternId,
      personId: person.id,
      effectiveFrom: values.effectiveFrom,
      timeZone: latest?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      minutes: weekDays.map((name) => Number(values[name] || 0)),
    }),
    submit: async (input) => {
      await create(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="New working pattern"
      description="What was planned before the first day keeps the old pattern."
      actionLabel="Save pattern"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <DatePicker
        {...form.field("effectiveFrom")}
        label="From"
        defaultValue={day(person.today)}
      />
      <div className="week-fields">
        {weekDays.map((name, index) => (
          <DurationField
            key={name}
            name={name}
            label={name}
            max={1440}
            defaultValue={(latest?.minutes ?? standardWeek)[index] ?? 0}
          />
        ))}
      </div>
    </FormDialog>
  );
}

export function AssignCalendarDialog({ person, onClose }: Props) {
  const calendars = useApiLookup(people.holidayCalendars, {}).data?.items.filter(
    ({ kind }) => kind === "holidays",
  );
  const assign = useCommand(people.assignHolidayCalendar);
  const form = useForm({
    schema: people.assignHolidayCalendar.input,
    read: ({ holidayCalendarId, effectiveFrom }) => ({
      personId: person.id,
      holidayCalendarId: holidayCalendarId || undefined,
      effectiveFrom,
    }),
    submit: async (input) => {
      await assign(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="Give a holiday calendar"
      actionLabel="Give calendar"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      {calendars?.length === 0 ? (
        <InlineAlert
          title="There are no holiday calendars yet"
          description={<TextLink href="/people/holidays">Add a calendar</TextLink>}
        />
      ) : null}
      <Select
        {...form.field("holidayCalendarId")}
        label="Calendar"
        placeholder="Choose a calendar"
        options={(calendars ?? []).map(({ id, name }) => ({ id, label: name }))}
      />
      <DatePicker
        {...form.field("effectiveFrom")}
        label="From"
        defaultValue={day(person.today)}
      />
    </FormDialog>
  );
}

export function TimeOffDialog({ onClose }: { onClose: () => void }) {
  const [timeOffId] = useState(newId);
  const request = useCommand(people.requestTimeOff);
  const form = useForm({
    schema: people.requestTimeOff.input,
    read: ({ startDate, endDate, minutesPerDay }) => ({
      timeOffId,
      startDate,
      endDate,
      minutesPerDay: minutesPerDay ? Number(minutesPerDay) : null,
    }),
    submit: async (input) => {
      await request(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="Request time off"
      description="It lowers your capacity once it is approved."
      actionLabel="Send request"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <DateRangePicker
        label="Dates"
        startName="startDate"
        endName="endDate"
        isInvalid={form.field("startDate").isInvalid || form.field("endDate").isInvalid}
        errorMessage="Choose the first and the last day."
      />
      <DurationField
        {...form.field("minutesPerDay")}
        label="Each day"
        description="Leave empty for whole days."
      />
    </FormDialog>
  );
}

type Affected = {
  id: string;
  label: string;
  startDate: string | null;
  endDate: string | null;
};

/** Records a person's last day, and then says what they are still planned on (I-ID-5). */
export function LastDayDialog({ person, onClose }: Props) {
  const [affected, setAffected] = useState<Affected[] | null>(null);
  const deactivate = useCommand(tenancy.deactivatePerson);
  const form = useForm({
    schema: tenancy.deactivatePerson.input,
    read: ({ endDate }) => ({ personId: person.id, endDate }),
    submit: async (input) => {
      const result = await deactivate(input);
      if (result.affected.length === 0) onClose();
      else setAffected(result.affected);
    },
  });
  if (affected) {
    return (
      <Dialog
        isOpen
        onOpenChange={onClose}
        title={`${person.fullName} still has work after that day`}
        description="Nothing of it was changed. Give it to somebody else, or end it."
        footer={
          <Button variant="primary" onPress={onClose}>
            Close
          </Button>
        }
      >
        <ul className="rows">
          {affected.map(({ id, label, startDate, endDate }) => (
            <li key={id} className="row">
              <span>{label}</span>
              <span className="quiet">
                {startDate && endDate ? daysText(startDate, endDate) : null}
              </span>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={`Record the last day of ${person.fullName}`}
      description="After it they lose access and have no working time. Their work and history stay."
      actionLabel="Record last day"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <DatePicker {...form.field("endDate")} label="Last day" />
    </FormDialog>
  );
}
