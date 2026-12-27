import { people, staffing } from "@vps/contracts";
import { newId } from "@vps/api-client";
import { useApiLookup, useCommand, useForm } from "@vps/api-client/react";
import {
  DateRangePicker,
  FormDialog,
  InlineAlert,
  Select,
  TextArea,
  TextLink,
} from "@vps/ui";
import { useState } from "react";
import { EffortFields } from "./EffortFields";
import { day, type EffortMode, type StaffingDetails } from "./text";

type Need = StaffingDetails["needs"][number];

const priorities = [
  { id: "none", label: "None" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

/** Which role a project needs, how much and when (DOM-007 §3). */
export function NeedDialog({
  project,
  need,
  onClose,
}: {
  project: { id: string; code: string; startDate: string; endDate: string };
  /** The need that changes; without one, a new need. */
  need?: Need;
  onClose: () => void;
}) {
  const [staffingDemandId] = useState(() => need?.id ?? newId());
  const [mode, setMode] = useState<EffortMode>(need?.mode ?? "percent");
  const [value, setValue] = useState<number | null>(need?.value ?? null);
  const [chosenRoleId, setRoleId] = useState<string | null>(need?.role.id ?? null);
  const roles = useApiLookup(people.roles, {}).data?.items;
  const create = useCommand(staffing.createStaffingDemand);
  const update = useCommand(staffing.updateStaffingDemand);
  const form = useForm({
    schema: staffing.createStaffingDemand.input,
    read: ({ roleId, startDate, endDate, priority, notes }) => ({
      staffingDemandId,
      projectId: project.id,
      roleId: roleId || undefined,
      startDate,
      endDate,
      mode,
      value: value ?? undefined,
      priority,
      notes,
    }),
    submit: async (input) => {
      if (need) {
        const { roleId, startDate, endDate, priority, notes } = input;
        const effort = { startDate, endDate, mode: input.mode, value: input.value };
        const { version } = need;
        await update({ staffingDemandId, version, roleId, effort, priority, notes });
      } else await create(input);
      onClose();
    },
  });
  const dates = need ?? project;
  const { isInvalid, errorMessage } = form.field("value");

  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={need ? "Change staffing need" : "New staffing need"}
      description={`${project.code}. Percent is of the organization's standard day.`}
      actionLabel={need ? "Save changes" : "Create staffing need"}
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      {roles?.length === 0 ? (
        <InlineAlert
          title="There are no roles yet"
          description={
            <>
              A need asks for a role. <TextLink href="/people/roles">Add roles</TextLink>{" "}
              first.
            </>
          }
        />
      ) : null}
      <Select
        {...form.field("roleId")}
        label="Role"
        placeholder="Choose a role"
        options={(roles ?? []).map(({ id, name }) => ({ id, label: name }))}
        // Controlled, because the choices arrive after the dialog has opened.
        selectedKey={chosenRoleId}
        onSelectionChange={setRoleId}
      />
      <EffortFields
        mode={mode}
        value={value}
        field={{ isInvalid, errorMessage }}
        percentLabel="Percent of a standard day"
        onModeChange={(next) => {
          setMode(next);
          setValue(null);
        }}
        onValueChange={setValue}
      />
      <DateRangePicker
        label="Dates"
        startName="startDate"
        endName="endDate"
        isInvalid={form.field("startDate").isInvalid || form.field("endDate").isInvalid}
        errorMessage="Choose the first and the last day."
        defaultValue={{ start: day(dates.startDate), end: day(dates.endDate) }}
      />
      <Select
        {...form.field("priority")}
        label="Priority"
        options={priorities}
        defaultSelectedKey={need?.priority ?? "none"}
      />
      <TextArea
        {...form.field("notes")}
        label="Notes"
        description="Optional"
        defaultValue={need?.notes ?? ""}
      />
    </FormDialog>
  );
}
