import { people, tenancy } from "@vps/contracts";
import { newId } from "@vps/api-client";
import { daysText } from "@vps/api-client/format";
import {
  useApiPages,
  useCommand,
  useForm,
  useSeesColleagues,
} from "@vps/api-client/react";
import {
  Avatar,
  Button,
  DurationCell,
  EmptyState,
  FormDialog,
  PageTitle,
  SegmentedControl,
  Select,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextField,
  TextLink,
  UserPlus,
  Users,
} from "@vps/ui";
import { useState, useTransition } from "react";
import { patternText } from "./text";

type Status = "active" | "inactive";

/** Everybody in the organization. A Member sees names and emails only (GOV-006 D-081). */
export function DirectoryPage() {
  return useSeesColleagues() ? <People /> : <Colleagues />;
}

function Colleagues() {
  const { items, hasMore, isLoadingMore, loadMore } = useApiPages(people.people, {});
  return (
    <div className="admin-page">
      <PageTitle title="People" description="Your colleagues in this organization." />
      <Table aria-label="People">
        <TableHeader>
          <TableColumn isRowHeader>Name</TableColumn>
          <TableColumn>Work email</TableColumn>
        </TableHeader>
        <TableBody>
          {items.map((colleague, index) => (
            // They have no id here, and their place in the list does not change.
            <TableRow key={index} id={String(index)} textValue={colleague.fullName}>
              <TableCell>
                <Name person={colleague.fullName} />
              </TableCell>
              <TextCell isMuted>{colleague.workEmail ?? undefined}</TextCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <More {...{ hasMore, isLoadingMore, loadMore }} />
    </div>
  );
}

function People() {
  const [status, setStatus] = useState<Status>("active");
  const [isPending, startTransition] = useTransition();
  const [isAdding, setAdding] = useState(false);
  const { items, hasMore, isLoadingMore, loadMore } = useApiPages(people.people, {
    status,
  });
  const rows = items.filter((person) => "id" in person);
  return (
    <div className="admin-page">
      <PageTitle
        title="People"
        description="Who works here, when, and who is away."
        actions={
          <Button variant="primary" iconStart={UserPlus} onPress={() => setAdding(true)}>
            Add person
          </Button>
        }
      />
      <div className="bar">
        <SegmentedControl
          aria-label="Show"
          items={[
            { id: "active", label: "Active" },
            { id: "inactive", label: "Inactive" },
          ]}
          selectedKey={status}
          onSelectionChange={(key) => startTransition(() => setStatus(key as Status))}
        />
      </div>
      <Table
        aria-label="People"
        isPending={isPending}
        renderEmptyState={() => (
          <EmptyState
            size="inline"
            icon={Users}
            title="Nobody here"
            description="People whose last day has passed are shown here."
          />
        )}
      >
        <TableHeader>
          <TableColumn isRowHeader defaultWidth="1fr" minWidth={200}>
            Name
          </TableColumn>
          <TableColumn defaultWidth={180}>Role</TableColumn>
          <TableColumn defaultWidth={240}>Working time</TableColumn>
          <TableColumn defaultWidth={120} align="end">
            This week
          </TableColumn>
          <TableColumn defaultWidth={240}>Next time off</TableColumn>
        </TableHeader>
        <TableBody>
          {rows.map((person) => (
            <TableRow key={person.id} id={person.id} textValue={person.fullName}>
              <TableCell>
                <Name person={person.fullName} href={`/m/${person.publicId}`} />
              </TableCell>
              <TextCell>{person.primaryRole?.name}</TextCell>
              <TextCell>
                {person.pattern ? patternText(person.pattern) : undefined}
              </TextCell>
              <DurationCell minutes={person.weekCapacity} />
              <TableCell>
                {person.pendingTimeOff > 0 ? (
                  <StatusLabel tone="attention">
                    {`${person.pendingTimeOff} to approve`}
                  </StatusLabel>
                ) : person.nextTimeOff ? (
                  daysText(person.nextTimeOff.startDate, person.nextTimeOff.endDate)
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <More {...{ hasMore, isLoadingMore, loadMore }} />
      {isAdding ? <AddPersonDialog onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

const Name = ({ person, href }: { person: string; href?: string }) => (
  <span className="name">
    <Avatar name={person} size="sm" decorative />
    {href ? (
      <TextLink variant="standalone" href={href}>
        {person}
      </TextLink>
    ) : (
      person
    )}
  </span>
);

function More({
  hasMore,
  isLoadingMore,
  loadMore,
}: {
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div>
      <Button onPress={loadMore} isPending={isLoadingMore}>
        Show more
      </Button>
    </div>
  );
}

function AddPersonDialog({ onClose }: { onClose: () => void }) {
  const [personId] = useState(newId);
  const add = useCommand(tenancy.createPerson);
  const form = useForm({
    schema: tenancy.createPerson.input,
    read: (values) => ({ ...values, personId, workEmail: values.workEmail || null }),
    submit: async (input) => {
      await add(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="Add a person"
      description="Somebody to plan with, who does not sign in. To let a person sign in, invite them in Settings, Members & roles."
      actionLabel="Add person"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField {...form.field("fullName")} label="Full name" autoComplete="off" />
      <TextField
        {...form.field("workEmail")}
        label="Work email"
        description="Optional"
        type="email"
        autoComplete="off"
      />
      <Select
        {...form.field("employmentType")}
        label="Employment"
        options={[
          { id: "employee", label: "Employee" },
          { id: "contractor", label: "Contractor" },
        ]}
        defaultSelectedKey="employee"
      />
    </FormDialog>
  );
}
