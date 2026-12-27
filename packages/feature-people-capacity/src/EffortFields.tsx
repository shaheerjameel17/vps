import { DurationField, SegmentedControl, TextField } from "@vps/ui";
import type { EffortMode } from "./text";

const modes: { id: EffortMode; label: string }[] = [
  { id: "percent", label: "Percent" },
  { id: "minutes_per_day", label: "Hours per day" },
  { id: "total_minutes", label: "Total effort" },
];

/** How much: a share of the day, hours for every working day, or hours in all (DOM-007 §4). */
export function EffortFields({
  mode,
  value,
  field,
  percentLabel,
  onModeChange,
  onValueChange,
}: {
  mode: EffortMode;
  value: number | null;
  field?: { isInvalid: boolean; errorMessage: string | undefined };
  percentLabel: string;
  onModeChange: (mode: EffortMode) => void;
  onValueChange: (value: number | null) => void;
}) {
  return (
    <>
      <SegmentedControl
        aria-label="Amount as"
        items={modes}
        selectedKey={mode}
        onSelectionChange={(key) => onModeChange(key as EffortMode)}
      />
      {mode === "percent" ? (
        <TextField
          {...field}
          label={percentLabel}
          description="From 1 to 100."
          inputMode="decimal"
          defaultValue={value === null ? "" : String(value / 100)}
          onChange={(text) => {
            const share = Math.round(Number(text) * 100);
            onValueChange(share >= 100 && share <= 10_000 ? share : null);
          }}
        />
      ) : (
        <DurationField
          key={mode}
          {...field}
          label={mode === "minutes_per_day" ? "Hours per day" : "Total effort"}
          description="For example 6h or 2h 30m."
          defaultValue={value}
          min={1}
          {...(mode === "minutes_per_day" ? { max: 1440 } : {})}
          onChange={onValueChange}
        />
      )}
    </>
  );
}
