import { isPermissionKey, type PermissionKey } from "@/lib/access-catalog";

export type AccessActor = { isOwner: boolean; keys: ReadonlySet<PermissionKey>; staffId?: number | null };

export function permits(actor: AccessActor, key: PermissionKey): boolean {
  return isPermissionKey(key) && (actor.isOwner || actor.keys.has(key));
}

export function canUpdateWorkflowTask(actor: AccessActor, assignedStaffId: number | null | undefined) {
  return permits(actor, "files.update") || (permits(actor, "files.update.own") && actor.staffId != null && actor.staffId === assignedStaffId);
}

export function canDelegate(actor: AccessActor, keys: readonly string[]): boolean {
  return keys.every((key) => isPermissionKey(key)
    ? permits(actor, key)
    : actor.isOwner);
}

export function parsePermissionKeys(input: unknown): PermissionKey[] | null {
  if (!Array.isArray(input) || input.length > 250) return null;
  const keys: PermissionKey[] = [];
  for (const value of input) {
    if (typeof value !== "string" || !isPermissionKey(value)) return null;
    keys.push(value);
  }
  return [...new Set(keys)];
}
