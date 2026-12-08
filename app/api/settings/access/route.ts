import bcrypt from "bcryptjs";
import { parseStaffLogin, staffPasswordMinimum } from "@/lib/staff-login-policy";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { isPermissionKey, listPermissions, normalizeRoleName } from "@/lib/access-catalog";
import { allowsRoute } from "@/lib/access-routes";
import { canDelegate, parsePermissionKeys, permits } from "@/lib/access-policy";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, sessionMatchesVersion, verifySession } from "@/lib/session-token";

class AccessError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function fail(status: number, message: string): never { throw new AccessError(status, message); }
function positiveId(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > 2147483647) {
    fail(400, "Invalid role or user.");
  }
  return value;
}

function caller(request: NextRequest): number {
  const id = verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (id === null) fail(401, "Sign in to continue.");
  return id;
}

async function actorById(db: Prisma.TransactionClient, id: number, token: string | undefined) {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      isOwner: true,
      loginDisabled: true,
      sessionVersion: true,
      staff: { select: { status: true } },
      accessRoles: { select: { role: { select: { grants: { select: { permissionKey: true } } } } } },
    },
  });
  if (!user || user.loginDisabled || user.staff?.status === false || !sessionMatchesVersion(token, user.sessionVersion)) fail(401, "Sign in to continue.");
  const keys = new Set(user.accessRoles.flatMap(({ role }) => role.grants.map((g) => g.permissionKey)).filter(isPermissionKey));
  return { isOwner: user.isOwner, keys };
}

function respond(error: unknown) {
  if (error instanceof AccessError) return NextResponse.json({ error: error.message }, { status: error.status });
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  if (code === "P2002" || code === "P2034" || code === "P2028") {
    return NextResponse.json({ error: "The name already exists or another change was saved. Refresh and try again." }, { status: 409 });
  }
  if (code === "P2021" || code === "P2022") {
    return NextResponse.json({ error: "Roles & Permissions has not been activated for this database yet." }, { status: 503 });
  }
  const errorType = error instanceof Error ? error.name : "Unexpected error";
  console.error("Access settings request failed:", typeof code === "string" ? code : errorType);
  return NextResponse.json({ error: "Unable to process the access settings request." }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const id = caller(request);
    const actor = await actorById(prisma, id, request.cookies.get(SESSION_COOKIE)?.value);
    if (!allowsRoute(actor, "/api/settings/access", "GET")) fail(403, "You do not have permission to view roles.");
    const canManage = permits(actor, "access.roles.manage");
    const canAssign = permits(actor, "access.roles.assign");
    const canCreateUser = permits(actor, "access.users.create") && canAssign;
    const canDelete = permits(actor, "access.roles.delete");
    const canManageLogins = permits(actor, "access.users.manage");
    const [roles, users, staff] = await Promise.all([
      prisma.accessRole.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true, name: true, _count: { select: { assignments: true } },
          grants: { select: { permissionKey: true }, orderBy: { permissionKey: "asc" } },
        },
      }),
      canAssign || canManageLogins ? prisma.user.findMany({
        where: { isOwner: false }, orderBy: { username: "asc" },
        select: { id: true, username: true, loginDisabled: true, staff: { select: { name: true, status: true } }, accessRoles: { select: { roleId: true } } },
      }) : [],
      canCreateUser ? prisma.staff.findMany({
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { id: true, name: true, status: true, loginUser: { select: { id: true } } },
      }) : [],
    ]);
    return NextResponse.json({
      permissions: listPermissions().map((p) => ({ ...p, assignable: permits(actor, p.key) })),
      roles: roles.map(({ id: roleId, name, grants, _count }) => {
        const keys = grants.map((g) => g.permissionKey);
        return { id: roleId, name, keys: keys.filter(isPermissionKey), assignedCount: _count.assignments, delegable: canDelegate(actor, keys) };
      }),
      users: users.map((u) => ({
        id: u.id, username: u.username, staffName: u.staff?.name ?? null, canChangeRoles: actor.isOwner || u.id !== id,
        roleIds: u.accessRoles.map((r) => r.roleId), loginDisabled: u.loginDisabled, inactiveStaff: u.staff?.status === false,
      })),
      staff: staff.map(member => ({ id: member.id, name: member.name, active: member.status, linked: Boolean(member.loginUser) })),
      canManage, canAssign, canCreateUser, canDelete, canManageLogins,
      staffPasswordMin: staffPasswordMinimum(request.nextUrl.hostname),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return respond(error); }
}

export async function POST(request: NextRequest) {
  try {
    const id = caller(request);
    const site = request.headers.get("sec-fetch-site");
    if (site === "cross-site" || site === "same-site") fail(403, "Cross-origin changes are not allowed.");
    if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
      fail(415, "Expected a JSON request.");
    }
    let data: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(await request.text());
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail(400, "Invalid request.");
      data = parsed as Record<string, unknown>;
    } catch { fail(400, "Invalid request."); }

    const result = await prisma.$transaction(async (tx) => {
      const actor = await actorById(tx, id, request.cookies.get(SESSION_COOKIE)?.value);
      if (!allowsRoute(actor, "/api/settings/access", "POST")) fail(403, "You do not have permission to manage role settings.");
      const action = data.action;
      const audit = (verb: string, roleId: number, description: string, metadata: object) =>
        tx.auditLog.create({ data: { userId: id, module: "ACCESS", action: verb, entity: "AccessRole", entityId: roleId, description, metadata: JSON.stringify(metadata) } });

      if (action === "create-user") {
        if (!permits(actor, "access.users.create")) fail(403, "You do not have permission to create staff logins.");
        const minimum = staffPasswordMinimum(request.nextUrl.hostname);
        const account = parseStaffLogin(data.username, data.password, minimum);
        if (!account) fail(400, `Use a 3-64 character username (letters, numbers, dots, dashes or underscores) and a password of at least ${minimum} characters and at most 72 bytes.`);
        const staffId = positiveId(data.staffId);
        const roleId = positiveId(data.roleId);
        if (!permits(actor, "access.roles.assign")) fail(403, "You do not have permission to assign roles.");
        const [staff, role] = await Promise.all([
          tx.staff.findUnique({ where: { id: staffId }, select: { status: true, loginUser: { select: { id: true } } } }),
          tx.accessRole.findUnique({ where: { id: roleId }, select: { grants: { select: { permissionKey: true } } } }),
        ]);
        if (!staff || !role) fail(404, "Staff member or role not found.");
        if (!staff.status) fail(409, "Activate this staff member before creating a login.");
        if (staff.loginUser) fail(409, "This staff member already has a login.");
        if (!canDelegate(actor, role.grants.map(g => g.permissionKey))) fail(403, "You cannot assign this role.");
        const duplicate = await tx.user.findUnique({ where: { username: account.username }, select: { id: true } });
        if (duplicate) fail(409, "That username is already in use.");
        const passwordHash = await bcrypt.hash(account.password, 12);
        const user = await tx.user.create({
          data: { username: account.username, passwordHash, isOwner: false, staffId, accessRoles: { create: { roleId } } },
          select: { id: true },
        });
        await tx.auditLog.create({ data: {
          userId: id, module: "ACCESS", action: "CREATE_STAFF_LOGIN", entity: "User",
          entityId: user.id, description: "Created staff login: " + account.username,
          metadata: JSON.stringify({ staffId, roleId }),
        } });
        return { userId: user.id };
      }

      if (action === "save-role") {
        if (!permits(actor, "access.roles.manage")) fail(403, "You do not have permission to edit roles.");
        const name = normalizeRoleName(data.name);
        const keys = parsePermissionKeys(data.keys);
        if (!name || !keys) fail(400, "Enter a valid role name and select valid permissions.");
        if (!canDelegate(actor, keys)) fail(403, "You can grant only permissions you hold.");
        const roleId = data.roleId === null ? null : positiveId(data.roleId);
        if (roleId === null) {
          const role = await tx.accessRole.create({
            data: { ...name, grants: { create: keys.map((permissionKey) => ({ permissionKey })) } },
            select: { id: true },
          });
          await audit("CREATE_ROLE", role.id, "Created role: " + name.name, { permissions: keys });
          return role;
        }
        const previous = await tx.accessRole.findUnique({
          where: { id: roleId }, select: { name: true, grants: { select: { permissionKey: true } } },
        });
        if (!previous) fail(404, "Role not found.");
        const previousKeys = previous.grants.map((g) => g.permissionKey);
        if (!canDelegate(actor, previousKeys)) fail(403, "You cannot edit a role with permissions you do not hold.");
        await tx.accessRoleGrant.deleteMany({ where: { roleId } });
        if (keys.length) await tx.accessRoleGrant.createMany({ data: keys.map((permissionKey) => ({ roleId, permissionKey })) });
        await tx.accessRole.update({ where: { id: roleId }, data: name });
        await audit("UPDATE_ROLE", roleId, "Updated role: " + name.name, { previousName: previous.name, previousPermissions: previousKeys, permissions: keys });
        return { id: roleId };
      }

      if (action === "delete-role") {
        if (!permits(actor, "access.roles.delete")) fail(403, "You do not have permission to delete roles.");
        const roleId = positiveId(data.roleId);
        const role = await tx.accessRole.findUnique({
          where: { id: roleId },
          select: { name: true, grants: { select: { permissionKey: true } }, _count: { select: { assignments: true } } },
        });
        if (!role) fail(404, "Role not found.");
        if (!canDelegate(actor, role.grants.map(g => g.permissionKey))) fail(403, "You cannot delete this role.");
        if (role._count.assignments) fail(409, "Remove this role from all users before deleting it.");
        const removed = await tx.accessRole.deleteMany({ where: { id: roleId, assignments: { none: {} } } });
        if (removed.count !== 1) fail(409, "The role changed. Refresh and try again.");
        await audit("DELETE_ROLE", roleId, "Deleted unassigned role: " + role.name, { roleName: role.name });
        return { id: roleId };
      }

      if (action === "set-login-disabled" || action === "reset-login-password") {
        if (!permits(actor, "access.users.manage")) fail(403, "You do not have permission to manage staff logins.");
        const userId = positiveId(data.userId);
        if (userId === id) fail(403, "Use Change Password for your own account.");
        const target = await tx.user.findUnique({
          where: { id: userId },
          select: { isOwner: true, loginDisabled: true, accessRoles: { select: { role: { select: { grants: { select: { permissionKey: true } } } } } } },
        });
        if (!target) fail(404, "Staff login not found.");
        if (target.isOwner || !canDelegate(actor, target.accessRoles.flatMap(({ role }) => role.grants.map((g) => g.permissionKey)))) {
          fail(403, "You cannot manage this login.");
        }
        let verb: string;
        if (action === "set-login-disabled") {
          if (typeof data.disabled !== "boolean") fail(400, "Choose whether to enable or disable the login.");
          if (target.loginDisabled === data.disabled) return { userId };
          await tx.user.update({ where: { id: userId }, data: { loginDisabled: data.disabled, sessionVersion: { increment: 1 } } });
          verb = data.disabled ? "DISABLE_STAFF_LOGIN" : "ENABLE_STAFF_LOGIN";
        } else {
          const minimum = staffPasswordMinimum(request.nextUrl.hostname);
          const input = parseStaffLogin("account", data.password, minimum);
          if (!input) fail(400, `Use at least ${minimum} characters and at most 72 bytes for the new password.`);
          const passwordHash = await bcrypt.hash(input.password, 12);
          await tx.user.update({ where: { id: userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
          verb = "RESET_STAFF_PASSWORD";
        }
        await tx.auditLog.create({ data: { userId: id, module: "ACCESS", action: verb, entity: "User", entityId: userId, description: "Staff login updated." } });
        return { userId };
      }

      if (action === "change-assigned-role") {
        if (!permits(actor, "access.roles.assign")) fail(403, "You do not have permission to assign roles.");
        const userId = positiveId(data.userId);
        const roleId = positiveId(data.roleId);
        const previousRoleId = data.previousRoleId === null ? null : positiveId(data.previousRoleId);
        if (!actor.isOwner && id === userId) fail(403, "You cannot change your own role assignments.");
        const [user, replacement, previous] = await Promise.all([
          tx.user.findUnique({ where: { id: userId }, select: { isOwner: true, username: true, accessRoles: { select: { roleId: true } } } }),
          tx.accessRole.findUnique({ where: { id: roleId }, select: { name: true, grants: { select: { permissionKey: true } } } }),
          previousRoleId === null ? null : tx.accessRole.findUnique({ where: { id: previousRoleId }, select: { name: true, grants: { select: { permissionKey: true } } } }),
        ]);
        if (!user || !replacement) fail(404, "Role or user not found.");
        if (user.isOwner) fail(403, "Owner accounts are protected.");
        const current = user.accessRoles.map((link) => link.roleId);
        if (previousRoleId === null ? current.length > 0 : !previous || !current.includes(previousRoleId)) {
          fail(409, "This user's roles changed. Refresh and try again.");
        }
        if (!canDelegate(actor, replacement.grants.map((grant) => grant.permissionKey)) ||
            (previous && !canDelegate(actor, previous.grants.map((grant) => grant.permissionKey)))) {
          fail(403, "You cannot assign or remove this role.");
        }
        if (current.includes(roleId)) fail(409, "This role is already assigned to the user.");
        if (previousRoleId !== null) {
          const removed = await tx.accessRoleAssignment.deleteMany({ where: { userId, roleId: previousRoleId } });
          if (removed.count !== 1) fail(409, "This user's roles changed. Refresh and try again.");
        }
        await tx.accessRoleAssignment.create({ data: { userId, roleId } });
        await audit("CHANGE_USER_ROLE", roleId, "Updated role for user: " + user.username, {
          targetUserId: userId, previousRoleId, previousRoleName: previous?.name ?? null, roleId, roleName: replacement.name,
        });
        return { userId };
      }

      if (action === "set-assignment") {
        if (!permits(actor, "access.roles.assign")) fail(403, "You do not have permission to assign roles.");
        const roleId = positiveId(data.roleId);
        const userId = positiveId(data.userId);
        const assigned = data.assigned;
        if (typeof assigned !== "boolean") fail(400, "Invalid assignment.");
        if (!actor.isOwner && id === userId) fail(403, "You cannot change your own role assignments.");
        const [role, user] = await Promise.all([
          tx.accessRole.findUnique({ where: { id: roleId }, select: { grants: { select: { permissionKey: true } } } }),
          tx.user.findUnique({ where: { id: userId }, select: { isOwner: true } }),
        ]);
        if (!role || !user) fail(404, "Role or user not found.");
        if (user.isOwner) fail(403, "Owner accounts are protected.");
        if (!canDelegate(actor, role.grants.map((g) => g.permissionKey))) fail(403, "You cannot assign or remove this role.");
        const link = { userId, roleId };
        const current = await tx.accessRoleAssignment.findUnique({ where: { userId_roleId: link }, select: { userId: true } });
        if (assigned !== Boolean(current)) {
          if (assigned) await tx.accessRoleAssignment.create({ data: link });
          else await tx.accessRoleAssignment.deleteMany({ where: link });
          await audit(assigned ? "ASSIGN_ROLE" : "REMOVE_ROLE", roleId, assigned ? "Assigned role to user" : "Removed role from user", { targetUserId: userId });
        }
        return { id: roleId };
      }
      return fail(400, "Unknown access settings action.");
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true, ...( "userId" in result ? { userId: result.userId } : { roleId: result.id }) });
  } catch (error) { return respond(error); }
}
