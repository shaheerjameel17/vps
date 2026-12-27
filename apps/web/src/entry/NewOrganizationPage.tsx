import { CreateOrganizationForm } from "@vps/feature-admin";
import { uuidv7 } from "uuidv7";
import { startOver } from "../navigation";

export function NewOrganizationPage() {
  return <CreateOrganizationForm newId={uuidv7} onCreated={() => startOver("/")} />;
}
