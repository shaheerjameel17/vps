import { assignableRoles, type Role } from "@vps/contracts";
import { useActiveMembership, type useForm } from "@vps/api-client/react";
import { Select } from "@vps/ui";
import { roleLabels } from "./labels";

const meaning: Partial<Record<Role, string>> = {
  owner: "An Owner can do everything, and decides who else is an Owner.",
  admin: "An Admin manages members and settings.",
  member: "A Member sees their own work.",
};

/** One role at a time: in S0 each of the three includes the one below it (DOM-009 §2). */
export function RoleSelect({
  field,
  selected,
  onChange,
}: {
  field: ReturnType<ReturnType<typeof useForm>["field"]>;
  selected: Role;
  onChange: (role: Role) => void;
}) {
  const { roles } = useActiveMembership();
  // Only an Owner may give the Owner role (DOM-009 §4). The server decides this again.
  const options = assignableRoles.filter(
    (role) => role !== "owner" || roles.includes("owner"),
  );
  return (
    <Select
      {...field}
      label="Role"
      description={meaning[selected]}
      options={options.map((role) => ({ id: role, label: roleLabels[role] }))}
      selectedKey={selected}
      onSelectionChange={(key) => onChange(key as Role)}
    />
  );
}
