// The one VultoProvider of the docs and the tests (Linear PLT-85): a fixed locale and clock,
// so a page reads the same on any machine and any day. The platform is the reader's own.
import { VultoProvider } from "@vps/ui";
import type { ReactNode } from "react";
import { docsNow, docsToday } from "./day";

export function DocsProvider({ children }: { children: ReactNode }) {
  return (
    <VultoProvider locale="en-GB" today={docsToday} now={docsNow}>
      {children}
    </VultoProvider>
  );
}
