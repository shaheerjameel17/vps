import { ChevronLeft, ChevronRight, IconButton } from "@vps/ui";

/** Twelve weeks back, twelve weeks on, and which ones are shown. */
export function WeeksNavigation({
  text,
  onMove,
}: {
  text: string;
  onMove: (step: -1 | 1) => void;
}) {
  return (
    <div className="bar__end">
      <IconButton
        icon={ChevronLeft}
        label="Previous 12 weeks"
        variant="secondary"
        size="sm"
        onPress={() => onMove(-1)}
      />
      <span aria-live="polite">{text}</span>
      <IconButton
        icon={ChevronRight}
        label="Next 12 weeks"
        variant="secondary"
        size="sm"
        onPress={() => onMove(1)}
      />
    </div>
  );
}
