import { PersonPage } from "@vps/feature-admin";
import { getRouteApi } from "@tanstack/react-router";

const personRoute = getRouteApi("/shell/m/$publicId");

export function Person() {
  const { publicId } = personRoute.useParams();
  return <PersonPage key={publicId} publicId={publicId} />;
}
