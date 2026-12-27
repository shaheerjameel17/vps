import type { ReactNode } from "react";

/**
 * A page that shows only a state. The states of @vps/ui have headings of the second level and
 * below, so this names the page for a screen reader.
 */
export function StatePage({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <h1 className="visually-hidden">{name}</h1>
      {children}
    </>
  );
}
