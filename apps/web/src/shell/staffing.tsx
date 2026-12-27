import { delivery } from "@vps/contracts";
import { useApiQuery } from "@vps/api-client/react";
import { StaffingTab } from "@vps/feature-people-capacity/staffing";
import { getRouteApi } from "@tanstack/react-router";
import { useBreadcrumb } from "./breadcrumb";

const staffingRoute = getRouteApi("/shell/p/$publicId/staffing");

/** The project's tab that the people and capacity feature fills (ENG-001 §2). */
export function Staffing() {
  const { publicId } = staffingRoute.useParams();
  const { name } = useApiQuery(delivery.project, { publicId });
  useBreadcrumb({ label: "Projects", href: "/projects" }, { label: name });
  return <StaffingTab key={publicId} publicId={publicId} />;
}
