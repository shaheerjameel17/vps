// Internal shared field box wrapper (Linear PLT-115, audit A-25).
// Renders either a plain `<div>` or React Aria `<Group>` with identical classes and attributes.
import type { ReactNode, Ref } from "react";
import { Group } from "react-aria-components";

export interface FieldBoxProps {
  /** Renders React Aria `<Group>` when `"group"`, or a plain `<div>` when `"div"`. */
  as?: "div" | "group";
  ref?: Ref<HTMLDivElement>;
  className: string;
  "data-has-icon"?: string;
  "data-size"?: string;
  children: ReactNode;
}

export function FieldBox({
  as = "div",
  ref,
  className,
  "data-has-icon": dataHasIcon,
  "data-size": dataSize,
  children,
}: FieldBoxProps) {
  if (as === "group") {
    return (
      <Group ref={ref} className={className} data-size={dataSize}>
        {children}
      </Group>
    );
  }
  return (
    <div ref={ref} className={className} data-has-icon={dataHasIcon} data-size={dataSize}>
      {children}
    </div>
  );
}
