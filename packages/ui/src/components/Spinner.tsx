// The spinner's drawing (Linear ENG-006 §6; PLT-59, PLT-83): Button's pending state and the
// Loading state's small areas share it. It is decorative; whatever holds it says what is
// loading.
import type { IconSize } from "../icons";
import { loadingText } from "./loadingText";
import "./Spinner.css";

export function SpinnerGlyph({ size }: { size: IconSize }) {
  return (
    <svg
      className="vps-spinner"
      data-size={size}
      viewBox="0 0 16 16"
      focusable="false"
      aria-hidden="true"
    >
      <circle className="vps-spinner__track" cx="8" cy="8" r="6" />
      <circle className="vps-spinner__arc" cx="8" cy="8" r="6" />
    </svg>
  );
}

export interface SpinnerProps {
  /** What is on its way, as it reads after "Loading": "the estimate". */
  label: string;
  size?: IconSize;
}

/**
 * A spinner for a small area of its own, such as a table cell (ENG-006 §19.4). It is named
 * but does not announce itself, so that many cells do not all speak at once; for one area
 * that should be announced, use LoadingState.
 */
export function Spinner({ label, size = "md" }: SpinnerProps) {
  return (
    <span className="vps-spinner-box" role="img" aria-label={loadingText(label)}>
      <SpinnerGlyph size={size} />
    </span>
  );
}
