// For the docs and tests only (Linear PLT-85): holds the icon buttons' tooltips open, so a
// page can show them without hover or focus. Exported from @vps/ui/internal.
import { createContext, type PropsWithChildren } from "react";

export const OpenTooltipsContext = createContext<true | undefined>(undefined);

export function OpenTooltips({ children }: PropsWithChildren) {
  return <OpenTooltipsContext value={true}>{children}</OpenTooltipsContext>;
}
