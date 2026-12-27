import { people } from "@vps/contracts";
import { useApiQuery } from "@vps/api-client/react";
import { PersonPage } from "@vps/feature-people-capacity";
import { getRouteApi } from "@tanstack/react-router";
import { useBreadcrumb } from "./breadcrumb";

const personRoute = getRouteApi("/shell/m/$publicId");

export function Person() {
  const { publicId } = personRoute.useParams();
  const { fullName } = useApiQuery(people.person, { publicId });
  useBreadcrumb({ label: "People", href: "/people" }, { label: fullName });
  return <PersonPage key={publicId} publicId={publicId} />;
}
