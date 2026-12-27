import { staffing } from "@vps/contracts";
import { daysText } from "@vps/api-client/format";
import { useCommand, useForm } from "@vps/api-client/react";
import { Button, ConfirmDialog, DatePicker, FormDialog } from "@vps/ui";
import { useState } from "react";
import { EffortDialog } from "./AllocateDialog";
import { day, type Effort } from "./text";

/** An allocation as the person page and the staffing tab know it. */
export type Booking = Effort & {
  id: string;
  version: number;
  person: { id: string; fullName: string };
  project: { id: string; code: string; status: string };
};

type Props = { booking: Booking; today: string; onClose: () => void };

/** Changes an allocation, ends it early, or takes it away before it has started. */
export function ChangeAllocationDialog({ booking, today, onClose }: Props) {
  const [step, setStep] = useState<"change" | "end" | "delete">("change");
  const change = useCommand(staffing.changeAllocation);
  if (step === "end") return <EndDialog {...{ booking, today, onClose }} />;
  if (step === "delete") return <DeleteDialog {...{ booking, today, onClose }} />;
  const { id: allocationId, version, startDate, endDate, mode, value } = booking;
  return (
    <EffortDialog
      title={`${booking.person.fullName} on ${booking.project.code}`}
      description={daysText(startDate, endDate)}
      action="Save"
      personId={booking.person.id}
      project={booking.project}
      allocationId={allocationId}
      initial={{ startDate, endDate, mode, value }}
      save={(effort, overallocationAck) =>
        change({
          allocationId,
          version,
          effort,
          ...(overallocationAck ? { overallocationAck } : {}),
        })
      }
      onClose={onClose}
    >
      <div>
        {startDate > today ? (
          <Button size="sm" onPress={() => setStep("delete")}>
            Remove allocation…
          </Button>
        ) : (
          <Button size="sm" onPress={() => setStep("end")}>
            End early…
          </Button>
        )}
      </div>
    </EffortDialog>
  );
}

function EndDialog({ booking, today, onClose }: Props) {
  const end = useCommand(staffing.endAllocation);
  const { id: allocationId, version, startDate, endDate } = booking;
  const form = useForm({
    schema: staffing.endAllocation.input,
    read: ({ lastDay }) => ({ allocationId, version, lastDay }),
    submit: async (input) => {
      await end(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="End this allocation early?"
      description={`${booking.person.fullName} on ${booking.project.code}, ${daysText(startDate, endDate)}. What is planned until the last day stays.`}
      actionLabel="End allocation"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <DatePicker
        {...form.field("lastDay")}
        label="Last day"
        defaultValue={day(today < endDate ? today : endDate)}
        minValue={day(startDate)}
        maxValue={day(endDate)}
      />
    </FormDialog>
  );
}

function DeleteDialog({ booking, onClose }: Props) {
  const remove = useCommand(staffing.deleteAllocation);
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title="Remove this allocation?"
      description={`${booking.person.fullName} on ${booking.project.code}, ${daysText(booking.startDate, booking.endDate)}. It has not started yet.`}
      actionLabel="Remove allocation"
      onAction={() => remove({ allocationId: booking.id, version: booking.version })}
    />
  );
}
