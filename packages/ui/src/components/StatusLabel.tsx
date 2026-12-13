// Status label (Linear ENG-006 §3.2, §6, §13.3; PLT-61): a coloured dot and text, no fill.
// It is static, so it needs no React Aria (ADR-013 §3.4). Status is never shown by colour
// alone (§8): the text is required, and the dot is hidden from assistive technology
// because the text already says it.
import type { ReactNode } from "react";
import { color } from "../tokens/generated/tokens";

/** The six statuses of ENG-006 §3.2; their meanings are fixed there. */
export const statusLabelTones = Object.keys(
  color.status,
) as (keyof typeof color.status)[];
export type StatusLabelTone = (typeof statusLabelTones)[number];

export const defaultStatusLabelTone: StatusLabelTone = "neutral";

export interface StatusLabelProps {
  /** The status in words: "Client review". Required, so colour is never the only signal. */
  children: ReactNode;
  /** One of the §3.2 statuses. It picks the dot's colour only. */
  tone?: StatusLabelTone;
}

/** Semantic tone badge for workflow or health statuses. */
export function StatusLabel({
  children,
  tone = defaultStatusLabelTone,
}: StatusLabelProps) {
  return (
    <span className="vps-status-label" data-tone={tone}>
      <span className="vps-status-label__dot" aria-hidden="true" />
      <span className="vps-status-label__text">{children}</span>
    </span>
  );
}
