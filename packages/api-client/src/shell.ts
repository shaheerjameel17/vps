import type { auth, tenancy } from "@vps/contracts";
import {
  meRequest,
  signOutRequest,
  switchOrganizationRequest,
} from "@vps/contracts/requests";

// The client reads only the request part of a definition, and the rest is for its types. The
// app shell uses these three, so that it does not load the schemas (ARC-008 §3).
export const me = meRequest as unknown as typeof tenancy.me;
export const switchOrganization =
  switchOrganizationRequest as unknown as typeof tenancy.switchOrganization;
export const signOut = signOutRequest as unknown as typeof auth.signOut;
