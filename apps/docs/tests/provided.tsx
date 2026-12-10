// The tests' provider (Linear PLT-85): the docs' own locale and clock, and whatever else a
// test needs on top, such as a platform or another day.
import { VultoProvider, type VultoProviderProps } from "@vps/ui";
import type { ReactNode } from "react";
import { DocsProvider } from "../src/DocsProvider";

export function provided(
  element: ReactNode,
  environment: Omit<VultoProviderProps, "children"> = {},
) {
  return (
    <DocsProvider>
      <VultoProvider {...environment}>{element}</VultoProvider>
    </DocsProvider>
  );
}
