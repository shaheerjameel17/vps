import { clients, delivery, people } from "@vps/contracts";
import { newId } from "@vps/api-client";
import {
  useActiveMembership,
  useApiList,
  useCommand,
  useForm,
} from "@vps/api-client/react";
import {
  Button,
  Combobox,
  DateRangePicker,
  Dialog,
  Select,
  SegmentedControl,
  Switch,
  TextField,
  FormDialog,
} from "@vps/ui";
import { Suspense, useState } from "react";
import { CodeField } from "./CodeField";
import { WorkList } from "./parts";
import { billingModels, currencies, day, timeZones, type Project } from "./text";

type Form = Pick<ReturnType<typeof useForm>, "field">;

const numberOr = <Empty,>(text: unknown, empty: Empty) =>
  typeof text === "string" && text.trim() ? Number(text) : empty;

function ClientField({ form, clientId }: { form: Form; clientId?: string | undefined }) {
  const items = useApiList(clients.clients, { status: "active", sort: "name" });
  return (
    <Combobox
      {...form.field("clientId")}
      label="Client"
      items={items.map(({ id, name }) => ({ id, label: name }))}
      defaultSelectedKey={clientId ?? null}
    />
  );
}

function ManagerField({ form, personId }: { form: Form; personId: string | undefined }) {
  const items = useApiList(people.people, { status: "active" }).filter(
    (person) => "id" in person,
  );
  return (
    <Combobox
      {...form.field("projectManagerId")}
      label="Project manager"
      items={items.map(({ id, fullName }) => ({
        id,
        label: fullName,
        variant: "person" as const,
      }))}
      defaultSelectedKey={personId ?? null}
    />
  );
}

function ProbabilityField({ form, value }: { form: Form; value: number }) {
  return (
    <TextField
      {...form.field("probability")}
      label="Probability in percent"
      description="How likely it is that the work comes, from 0 to 100."
      inputMode="numeric"
      defaultValue={String(value)}
    />
  );
}

function DatesField({ form, project }: { form: Form; project?: Project }) {
  return (
    <DateRangePicker
      label="Dates"
      startName="startDate"
      endName="endDate"
      isInvalid={form.field("startDate").isInvalid || form.field("endDate").isInvalid}
      errorMessage="Choose the first and the last day."
      defaultValue={
        project ? { start: day(project.startDate), end: day(project.endDate) } : null
      }
    />
  );
}

/** Adds work that may come, or work that was won (DOM-003 §3). */
export function NewProjectDialog(props: {
  onCreated: (publicId: string) => void;
  onClose: () => void;
}) {
  return (
    <Suspense fallback={null}>
      <NewProject {...props} />
    </Suspense>
  );
}

function NewProject({
  onCreated,
  onClose,
}: {
  onCreated: (publicId: string) => void;
  onClose: () => void;
}) {
  const { personId } = useActiveMembership();
  const [projectId] = useState(newId);
  const [name, setName] = useState("");
  const [type, setType] = useState<"client" | "internal">("client");
  const [status, setStatus] = useState<"tentative" | "confirmed">("tentative");
  const create = useCommand(delivery.createProject);
  const form = useForm({
    schema: delivery.createProject.input,
    read: (values) => ({
      projectId,
      type,
      status,
      name: values.name,
      code: values.code,
      startDate: values.startDate,
      endDate: values.endDate,
      projectManagerId: values.projectManagerId || undefined,
      ...(type === "client"
        ? { clientId: values.clientId || undefined, billingModel: values.billingModel }
        : {}),
      ...(status === "tentative"
        ? { probability: numberOr(values.probability, undefined) }
        : {}),
    }),
    submit: async (input) => {
      const { publicId } = await create(input);
      onClose();
      onCreated(publicId);
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="New project"
      actionLabel="Create project"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <SegmentedControl
        aria-label="Kind of project"
        items={[
          { id: "client", label: "For a client" },
          { id: "internal", label: "Internal" },
        ]}
        selectedKey={type}
        onSelectionChange={(key) => setType(key as typeof type)}
      />
      <TextField
        {...form.field("name")}
        label="Name"
        value={name}
        onChange={setName}
        autoComplete="off"
      />
      <CodeField
        field={form.field("code")}
        name={name}
        description="The numbers of its tasks start with it. It cannot change later."
      />
      {type === "client" ? (
        <>
          <ClientField form={form} />
          <Select
            {...form.field("billingModel")}
            label="Billing"
            options={billingModels}
            defaultSelectedKey="fixed_fee"
          />
        </>
      ) : null}
      <SegmentedControl
        aria-label="Status"
        items={[
          { id: "tentative", label: "Tentative" },
          { id: "confirmed", label: "Confirmed" },
        ]}
        selectedKey={status}
        onSelectionChange={(key) => setStatus(key as typeof status)}
      />
      {status === "tentative" ? <ProbabilityField form={form} value={50} /> : null}
      <DatesField form={form} />
      <ManagerField form={form} personId={personId} />
    </FormDialog>
  );
}

/** Changes a project, and then says which work is outside its new dates (I-PRJ-3). */
export function EditProjectDialog(props: { project: Project; onClose: () => void }) {
  return (
    <Suspense fallback={null}>
      <EditProject {...props} />
    </Suspense>
  );
}

function EditProject({ project, onClose }: { project: Project; onClose: () => void }) {
  type Result = Awaited<ReturnType<typeof update>>;
  const [outside, setOutside] = useState<Result["outside"] | null>(null);
  const [isBillable, setBillable] = useState(project.defaultBillable);
  const update = useCommand(delivery.updateProject);
  const isClientWork = project.type === "client";
  const isTentative = project.status === "tentative";
  const form = useForm({
    schema: delivery.updateProject.input,
    read: (values) => ({
      projectId: project.id,
      version: project.version,
      name: values.name,
      startDate: values.startDate,
      endDate: values.endDate,
      timeZone: values.timeZone || undefined,
      currency: values.currency || undefined,
      projectManagerId: values.projectManagerId || undefined,
      defaultRevisionAllowance: numberOr(values.defaultRevisionAllowance, null),
      ...(isClientWork
        ? {
            clientId: values.clientId || undefined,
            billingModel: values.billingModel,
            defaultBillable: isBillable,
          }
        : {}),
      ...(isTentative ? { probability: numberOr(values.probability, undefined) } : {}),
    }),
    submit: async (input) => {
      const result = await update(input);
      if (result.outside.length === 0) onClose();
      else setOutside(result.outside);
    },
  });

  if (outside) {
    return (
      <Dialog
        isOpen
        onOpenChange={onClose}
        title="Some work is outside the new dates"
        description="The project was saved. Nothing of this work was changed."
        footer={
          <Button variant="primary" onPress={onClose}>
            Close
          </Button>
        }
      >
        <WorkList items={outside} />
      </Dialog>
    );
  }
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={`Edit ${project.code}`}
      actionLabel="Save changes"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField
        {...form.field("name")}
        label="Name"
        defaultValue={project.name}
        autoComplete="off"
      />
      {isTentative ? (
        <ProbabilityField form={form} value={project.probability ?? 50} />
      ) : null}
      <DatesField form={form} project={project} />
      <ManagerField form={form} personId={project.projectManager.id} />
      {isClientWork ? (
        <>
          <ClientField form={form} clientId={project.client?.id} />
          <Select
            {...form.field("billingModel")}
            label="Billing"
            options={billingModels}
            defaultSelectedKey={project.billingModel}
          />
          <Switch isSelected={isBillable} onChange={setBillable}>
            New allocations are billable
          </Switch>
        </>
      ) : null}
      <TextField
        {...form.field("defaultRevisionAllowance")}
        label="Rounds of changes included"
        description="Leave empty if nobody counts them."
        inputMode="numeric"
        defaultValue={project.defaultRevisionAllowance?.toString() ?? ""}
      />
      <Combobox
        {...form.field("currency")}
        label="Currency"
        items={currencies}
        defaultSelectedKey={project.currency}
      />
      <Combobox
        {...form.field("timeZone")}
        label="Time zone"
        items={timeZones}
        defaultSelectedKey={project.timeZone}
      />
    </FormDialog>
  );
}
