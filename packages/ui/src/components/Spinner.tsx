// The spinner's drawing (Linear ENG-006 §6; PLT-59, PLT-83): Button's pending state and the
// Loading state's small areas share it. It is decorative; whatever holds it says what is
// loading.
import type { IconSize } from "../icons";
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
