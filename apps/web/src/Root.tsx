import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { VultoProvider } from "@vps/ui";
import { useEffect } from "react";

/** Every page: the design system's settings, and the name of the page in the browser tab. */
export function Root() {
  const router = useRouter();
  const title = useRouterState({
    select: ({ matches }) => matches.at(-1)?.staticData.title,
  });
  useEffect(() => {
    document.title = title ? `${title} · Vulto` : "Vulto";
  }, [title]);
  return (
    <VultoProvider locale="en-GB" navigate={(href) => void router.navigate({ href })}>
      <Outlet />
    </VultoProvider>
  );
}
