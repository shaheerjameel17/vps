import { people } from "@vps/contracts";
import { newId } from "@vps/api-client";
import { useApiQuery, useCommand, useForm } from "@vps/api-client/react";
import {
  Button,
  EmptyState,
  FormDialog,
  PageTitle,
  Plus,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextField,
  UserCheck,
} from "@vps/ui";
import { useState } from "react";

type Role = { id: string; name: string };

/** The roles that people have and projects ask for (DOM-007 §2). */
export function RolesPage() {
  const { items } = useApiQuery(people.roles, {});
  const [open, setOpen] = useState<"new" | Role | null>(null);
  return (
    <div className="admin-page">
      <PageTitle
        title="Roles"
        description="What people do, and what projects ask for."
        actions={
          <Button variant="primary" iconStart={Plus} onPress={() => setOpen("new")}>
            New role
          </Button>
        }
      />
      <Table
        aria-label="Roles"
        renderEmptyState={() => (
          <EmptyState
            size="inline"
            icon={UserCheck}
            title="No roles yet"
            description="Add the roles of your company, such as Designer. A staffing need asks for one."
          />
        )}
      >
        <TableHeader>
          <TableColumn isRowHeader>Role</TableColumn>
          <TableColumn defaultWidth={120} align="end">
            Actions
          </TableColumn>
        </TableHeader>
        <TableBody>
          {items.map((role) => (
            <TableRow key={role.id} id={role.id} textValue={role.name}>
              <TableCell>{role.name}</TableCell>
              <TableCell align="end">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Rename ${role.name}`}
                  onPress={() => setOpen(role)}
                >
                  Rename
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {open === "new" ? <NewRoleDialog onClose={() => setOpen(null)} /> : null}
      {open && open !== "new" ? (
        <RenameRoleDialog role={open} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}

function NewRoleDialog({ onClose }: { onClose: () => void }) {
  const [roleId] = useState(newId);
  const create = useCommand(people.createRole);
  const form = useForm({
    schema: people.createRole.input,
    read: ({ name }) => ({ roleId, name }),
    submit: async (input) => {
      await create(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title="New role"
      actionLabel="Add role"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField {...form.field("name")} label="Name" autoComplete="off" />
    </FormDialog>
  );
}

function RenameRoleDialog({ role, onClose }: { role: Role; onClose: () => void }) {
  const rename = useCommand(people.renameRole);
  const form = useForm({
    schema: people.renameRole.input,
    read: ({ name }) => ({ roleId: role.id, name }),
    submit: async (input) => {
      await rename(input);
      onClose();
    },
  });
  return (
    <FormDialog
      isOpen
      onOpenChange={onClose}
      title={`Rename ${role.name}`}
      actionLabel="Save name"
      {...form.formProps}
      errorMessage={form.error}
      isPending={form.isPending}
    >
      <TextField
        {...form.field("name")}
        label="Name"
        defaultValue={role.name}
        autoComplete="off"
      />
    </FormDialog>
  );
}
