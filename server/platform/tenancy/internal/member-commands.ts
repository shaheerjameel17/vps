import { tenancy, type Role } from "@vps/contracts";
import { AppError, handleCommand } from "../../kernel/public";
import { withdrawInvitation } from "./invitations";
import {
  changeMember,
  findMember,
  lockMembers,
  requireActivePerson,
  requireMember,
  requireRoleChange,
} from "./members";

const changeMemberRoles = handleCommand(
  tenancy.changeMemberRoles,
  async ({ unitOfWork, actor }, { personId, roles, version }) => {
    await lockMembers(unitOfWork, actor);
    const member = await requireMember(unitOfWork, personId);
    requireRoleChange(actor, member.roles, roles);
    if (version !== undefined && version !== member.version) {
      throw new AppError("VERSION_CONFLICT", { version: member.version });
    }
    const next = await changeMember(unitOfWork, member, { roles });
    return {
      result: { personId },
      versions: { [personId]: next },
      audit: {
        targetIds: [personId],
        changes: { roles: { from: member.roles, to: roles } },
      },
    };
  },
);

const suspendMember = handleCommand(
  tenancy.suspendMember,
  async ({ unitOfWork, actor }, { personId }) => {
    await lockMembers(unitOfWork, actor);
    const member = await requireMember(unitOfWork, personId);
    requireRoleChange(actor, member.roles, []);
    const version = await changeMember(unitOfWork, member, { status: "suspended" });
    return {
      result: { personId },
      versions: { [personId]: version },
      audit: {
        targetIds: [personId],
        changes: { status: { from: member.status, to: "suspended" } },
      },
    };
  },
);

const reactivateMember = handleCommand(
  tenancy.reactivateMember,
  async ({ unitOfWork, actor }, { personId }) => {
    await lockMembers(unitOfWork, actor);
    await requireActivePerson(unitOfWork, personId);
    const member = await requireMember(unitOfWork, personId);
    // An open invitation has lost its purpose, and would change the roles later.
    const invitation = await withdrawInvitation(unitOfWork, personId);
    requireRoleChange(actor, [...member.roles, ...(invitation?.roles ?? [])], []);
    if (member.status !== "suspended") {
      throw new AppError("WRONG_STATUS", { status: member.status });
    }
    const version = await changeMember(unitOfWork, member, { status: "active" });
    return {
      result: { personId },
      versions: { [personId]: version },
      audit: {
        targetIds: [personId],
        changes: { status: { from: "suspended", to: "active" } },
      },
    };
  },
);

const removeMember = handleCommand(
  tenancy.removeMember,
  async ({ unitOfWork, actor }, { personId }) => {
    await lockMembers(unitOfWork, actor);
    const member = await findMember(unitOfWork, personId);
    const hasPlace = member !== undefined && member.status !== "removed";
    const invitation = await withdrawInvitation(unitOfWork, personId);
    if (!hasPlace && !invitation) throw new AppError("NOT_FOUND");
    requireRoleChange(
      actor,
      [...(member?.roles ?? []), ...(invitation?.roles ?? [])],
      [],
    );
    const versions = hasPlace
      ? { [personId]: await changeMember(unitOfWork, member, { status: "removed" }) }
      : {};
    return {
      result: { personId },
      versions,
      audit: {
        targetIds: [personId],
        changes: {
          status: { from: hasPlace ? member.status : "invited", to: "removed" },
        },
      },
    };
  },
);

const transferOwnership = handleCommand(
  tenancy.transferOwnership,
  async ({ unitOfWork, actor }, { personId }) => {
    await lockMembers(unitOfWork, actor);
    requireRoleChange(actor, ["owner"], ["owner"]);
    const target = await requireMember(unitOfWork, personId);
    const current = await requireMember(unitOfWork, actor.membership.personId);
    if (target.status !== "active") throw new AppError("NOT_FOUND");
    if (target.id === current.id) {
      throw new AppError("VALIDATION_FAILED", {
        issues: [{ path: "personId", message: "Choose another member." }],
      });
    }
    const swap = (roles: Role[], drop: Role, add: Role): Role[] => [
      ...new Set<Role>([add, ...roles.filter((role) => role !== drop)]),
    ];
    const targetRoles = swap(target.roles, "admin", "owner");
    const currentRoles = swap(current.roles, "owner", "admin");
    // First the new Owner: at no moment is there none.
    const versions = {
      [target.personId]: await changeMember(unitOfWork, target, { roles: targetRoles }),
      [current.personId]: await changeMember(unitOfWork, current, {
        roles: currentRoles,
      }),
    };
    return {
      result: { personId },
      versions,
      audit: {
        targetIds: [target.personId, current.personId],
        changes: { owner: { from: current.personId, to: target.personId } },
      },
    };
  },
);

export const memberCommands = [
  changeMemberRoles,
  suspendMember,
  reactivateMember,
  removeMember,
  transferOwnership,
];
