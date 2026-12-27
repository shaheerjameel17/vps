import { people } from "@vps/contracts";
import { newId, type QueryResult } from "@vps/api-client";
import { dayText } from "@vps/api-client/format";
import { messageOf, useApiQuery, useCommand, useForm } from "@vps/api-client/react";
import {
  Button,
  CalendarDays,
  DatePicker,
  DurationField,
  EmptyState,
  formatDuration,
  IconButton,
  InlineAlert,
  Plus,
  RadioGroup,
  Radio,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextField,
  Trash2,
  FormDialog,
  PageTitle,
} from "@vps/ui";
import { useState } from "react";

type Calendar = QueryResult<typeof people.holidayCalendars>["items"][number];

/** Days on which nobody works: public holidays, and the company's own closures (DOM-006 §4). */
export function HolidaysPage() {
  const { items } = useApiQuery(people.holidayCalendars, {});
  const [isAdding, setAdding] = useState(false);
  return (
    <div className="admin-page">
      <PageTitle
        title="Holidays"
        description="Days off that lower everybody's capacity. Give a person their calendar on their own page."
        actions={
          <Button variant="primary" iconStart={Plus} onPress={() => setAdding(true)}>
            New calendar
          </Button>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No holiday calendars yet"
          description="Add a calendar for each country your people work in."
          action={{ label: "New calendar", onAction: () => setAdding(true) }}
        />
      ) : (
        items.map((calendar) => <CalendarSection key={calendar.id} calendar={calendar} />)
      )}
      {isAdding ? <NewCalendarDialog onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

function CalendarSection({ calendar }: { calendar: Calendar }) {
  const [isAdding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = useCommand(people.removeHoliday);
  const removeDate = async (date: string) => {
    setError(null);
    try {
      await remove({ holidayCalendarId: calendar.id, date });
    } catch (caught) {
      setError(messageOf(caught));
    }
  };
  return (
    <section className="section" aria-label={calendar.name}>
      <div className="bar">
        <h2 className="section-title">{calendar.name}</h2>
        <span className="quiet">
          {calendar.kind === "closures"
            ? "For everybody"
            : "For the people who have this calendar"}
        </span>
        <div className="bar__end">
          <Button
            size="sm"
            aria-label={`Add day to ${calendar.name}`}
            onPress={() => setAdding(true)}
          >
            Add day
          </Button>
        </div>
      </div>
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      {calendar.holidays.length === 0 ? (
        <p className="quiet">No days yet.</p>
      ) : (
        <Table aria-label={`Days in ${calendar.name}`}>
          <TableHeader>
            <TableColumn defaultWidth={160}>Date</TableColumn>
            <TableColumn isRowHeader>Name</TableColumn>
            <TableColumn defaultWidth={160}>Time off</TableColumn>
            <TableColumn defaultWidth={96} align="end">
              Actions
            </TableColumn>
          </TableHeader>
          <TableBody>
            {calendar.holidays.map(({ date, name, minutesOff }) => (
              <TableRow key={date} id={date} textValue={name}>
                <TextCell>{dayText(date)}</TextCell>
                <TextCell>{name}</TextCell>
                <TextCell>
                  {minutesOff === null ? "Whole day" : formatDuration(minutesOff)}
                </TextCell>
                <TableCell align="end">
                  <IconButton
                    icon={Trash2}
                    size="sm"
                    variant="ghost"
                    label={`Remove ${name}, ${dayText(date)}`}
                    onPress={() => void removeDate(date)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {isAdding ? (
        <HolidayDialog calendar={calendar} onClose={() => setAdding(false)} />
      ) : null}
    </section>
  );
}

function NewCalendarDialog({ onClose }: { onClose: () => void }) {
  const [holidayCalendarId] = useState(newId);
  const create = useCommand(people.createHolidayCalendar);
  const form = useForm({
    schema: people.createHolidayCalendar.input,
    read: ({ name, kind }) => ({ holidayCalendarId, name, kind }),
    submit: async (input) => {
      await create(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="New holiday calendar"
      actionLabel="Add calendar"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField
        {...form.field("name")}
        label="Name"
        description="For example the country: United Kingdom."
        autoComplete="off"
      />
      <RadioGroup label="For" name="kind" defaultSelectedKey="holidays">
        <Radio value="holidays">The people I give it to</Radio>
        <Radio value="closures">Everybody: days the company is closed</Radio>
      </RadioGroup>
    </FormDialog>
  );
}

function HolidayDialog({
  calendar,
  onClose,
}: {
  calendar: Calendar;
  onClose: () => void;
}) {
  const set = useCommand(people.setHoliday);
  const form = useForm({
    schema: people.setHoliday.input,
    read: ({ date, name, minutesOff }) => ({
      holidayCalendarId: calendar.id,
      date,
      name,
      minutesOff: minutesOff ? Number(minutesOff) : null,
    }),
    submit: async (input) => {
      await set(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={`Add a day to ${calendar.name}`}
      actionLabel="Add day"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField {...form.field("name")} label="Name" autoComplete="off" />
      <DatePicker {...form.field("date")} label="Date" />
      <DurationField
        {...form.field("minutesOff")}
        label="Time off"
        description="Leave empty for the whole day."
      />
    </FormDialog>
  );
}
