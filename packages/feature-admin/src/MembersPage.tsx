import { tenancy } from "@vps/contracts";
import { useActiveMembership, useApiPages, useCommand } from "@vps/api-client/react";
import {
  Button,
  ConfirmDialog,
  Ellipsis,
  IconButton,
  MenuItem,
  MenuTrigger,
  NoPermissionState,
  StatusCell,
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
  TextCell,
  TextLink,
  Trash2,
  UserPlus,
} from "@vps/ui";
import { useState } from "react";
import { ChangeRoleDialog } from "./ChangeRoleDialog";
import { InviteDialog } from "./InviteDialog";
import { memberStatuses, rolesText, type Member } from "./labels";
import { PageTop } from "./PageTop";
import { ReactivateDialog } from "./ReactivateDialog";

/** Settings, Members & roles (PRD-008 §3): who can sign in here, and as what. */
export function MembersPage() {
  const { capabilities } = useActiveMembership();
  if (!capabilities.includes("tenancy.members.manage")) {
    return (
      <div className="admin-page">
        <PageTop title="Members" />
        <NoPermissionState
          title="Members are managed by Owners and Admins"
          description="Ask an Owner or an Admin of your organization to change your role."
        />
      </div>
    );
  }
  return <Members />;
}

type OpenDialog = {
  action: "role" | "suspend" | "reactivate" | "remove";
  member: Member;
};

function Members() {
  const { items, hasMore, isLoadingMore, loadMore } = useApiPages(tenancy.members, {});
  const [isInviting, setInviting] = useState(false);
  const [open, setOpen] = useState<OpenDialog | null>(null);
  const close = () => setOpen(null);

  return (
    <div className="admin-page">
      <PageTop
        title="Members"
        description="Everyone who can sign in to this organization, and open invitations."
        actions={
          <Button
            variant="primary"
            iconStart={UserPlus}
            onPress={() => setInviting(true)}
          >
            Invite
          </Button>
        }
      />
      <Table aria-label="Members">
        <TableHeader>
          <TableColumn id="name" isRowHeader>
            Name
          </TableColumn>
          <TableColumn id="email">Email</TableColumn>
          <TableColumn id="role">Role</TableColumn>
          <TableColumn id="status">Status</TableColumn>
          <TableColumn id="actions" align="end">
            Actions
          </TableColumn>
        </TableHeader>
        <TableBody items={items.map((member) => ({ ...member, id: member.personId }))}>
          {(member) => (
            <TableRow id={member.id} textValue={member.fullName}>
              <TableCell>
                <TextLink variant="standalone" href={`/m/${member.publicId}`}>
                  {member.fullName}
                </TextLink>
              </TableCell>
              <TextCell isMuted>{member.email ?? undefined}</TextCell>
              <TextCell>{rolesText(member.roles)}</TextCell>
              <StatusCell tone={memberStatuses[member.status].tone}>
                {memberStatuses[member.status].label}
              </StatusCell>
              <TableCell align="end">
                <MemberMenu
                  member={member}
                  onChoose={(action) => setOpen({ action, member })}
                />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {hasMore ? (
        <div>
          <Button onPress={loadMore} isPending={isLoadingMore}>
            Show more
          </Button>
        </div>
      ) : null}
      {isInviting ? <InviteDialog onClose={() => setInviting(false)} /> : null}
      {open?.action === "role" ? (
        <ChangeRoleDialog member={open.member} onClose={close} />
      ) : null}
      {open?.action === "suspend" ? (
        <SuspendDialog member={open.member} onClose={close} />
      ) : null}
      {open?.action === "reactivate" ? (
        <ReactivateDialog member={open.member} onClose={close} />
      ) : null}
      {open?.action === "remove" ? (
        <RemoveDialog member={open.member} onClose={close} />
      ) : null}
    </div>
  );
}

function MemberMenu({
  member,
  onChoose,
}: {
  member: Member;
  onChoose: (action: OpenDialog["action"]) => void;
}) {
  const { roles } = useActiveMembership();
  // An Admin may not touch an Owner. Hidden, not disabled (PRD-008 §2).
  if (member.roles.includes("owner") && !roles.includes("owner")) return null;
  const isInvited = member.status === "invited";
  return (
    <MenuTrigger
      aria-label={`Actions for ${member.fullName}`}
      onAction={(key) => onChoose(key as OpenDialog["action"])}
      trigger={
        <IconButton
          icon={Ellipsis}
          label={`Actions for ${member.fullName}`}
          variant="ghost"
          size="sm"
        />
      }
    >
      {isInvited ? null : <MenuItem id="role">Change role…</MenuItem>}
      {member.status === "active" ? <MenuItem id="suspend">Suspend…</MenuItem> : null}
      {member.status === "suspended" ? (
        <MenuItem id="reactivate">Reactivate…</MenuItem>
      ) : null}
      <MenuItem id="remove" isDanger icon={Trash2}>
        {isInvited ? "Withdraw invitation…" : "Remove…"}
      </MenuItem>
    </MenuTrigger>
  );
}

function SuspendDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const suspend = useCommand(tenancy.suspendMember);
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title={`Suspend ${member.fullName}?`}
      description="They lose access at once. Their work and history stay. You can reactivate them later."
      actionLabel="Suspend member"
      onAction={() => suspend({ personId: member.personId })}
    />
  );
}

function RemoveDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const remove = useCommand(tenancy.removeMember);
  const isInvited = member.status === "invited";
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title={
        isInvited
          ? `Withdraw the invitation of ${member.fullName}?`
          : `Remove ${member.fullName}?`
      }
      description={
        isInvited
          ? "The link in their email stops working."
          : "They lose access at once. Their work and history stay."
      }
      actionLabel={isInvited ? "Withdraw invitation" : "Remove member"}
      onAction={() => remove({ personId: member.personId })}
    />
  );
}
