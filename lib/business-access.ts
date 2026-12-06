import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isPermissionKey, type PermissionKey } from "@/lib/access-catalog";
import { permits, type AccessActor } from "@/lib/access-policy";
import { allowsRoute } from "@/lib/access-routes";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, sessionMatchesVersion, verifySession } from "@/lib/session-token";

export async function loadBusinessActor(id: number, token: string | undefined): Promise<AccessActor | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { isOwner: true, staffId: true, loginDisabled: true, sessionVersion: true, staff: { select: { status: true } }, accessRoles: { select: { role: { select: { grants: { select: { permissionKey: true } } } } } } },
  });
  if (!user || user.loginDisabled || user.staff?.status === false || !sessionMatchesVersion(token, user.sessionVersion)) return null;
  return {
    isOwner: user.isOwner,
    staffId: user.staffId,
    keys: new Set(user.accessRoles.flatMap(({ role }) => role.grants.map((grant) => grant.permissionKey)).filter(isPermissionKey)),
  };
}

export const getBusinessActor = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const id = verifySession(token);
  return id === null ? null : loadBusinessActor(id, token);
});

function response(status: number, message: string) {
  return NextResponse.json({ success: false, message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function authorize(check: (actor: AccessActor) => boolean) {
  try {
    const actor = await getBusinessActor();
    if (!actor) return response(401, "Sign in to continue.");
    return check(actor) ? null : response(403, "You do not have permission for this action.");
  } catch {
    return response(503, "Unable to verify your access. Please try again.");
  }
}

export function authorizeBusinessApi(path: string, method: string) {
  return authorize((actor) => allowsRoute(actor, path, method));
}

export function authorizeBusinessPermission(key: PermissionKey) {
  return authorize((actor) => permits(actor, key));
}

export async function authorizeBusinessPage(path: string) {
  const actor = await getBusinessActor();
  if (!actor) redirect("/login");
  if (!allowsRoute(actor, path, "GET")) redirect("/access-denied");
  return actor;
}
