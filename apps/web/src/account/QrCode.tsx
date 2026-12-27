import type { ReactNode } from "react";
import { encode } from "uqr";

/** The empty edge that a camera needs around a code, in modules. */
const quietZone = 4;

/**
 * Dark on white in both themes, because many camera apps do not read a light code on a dark
 * field. Drawn here, so what it holds goes nowhere else.
 */
export default function QrCode({
  text,
  label,
}: {
  text: string;
  label: string;
}): ReactNode {
  const { data, size } = encode(text, { ecc: "M", border: quietZone });
  const modules = data.flatMap((row, y) =>
    row.map((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : "")),
  );
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <rect width={size} height={size} fill="white" />
      <path d={modules.join("")} fill="black" shapeRendering="crispEdges" />
    </svg>
  );
}
