"use client";

import { confirmAction } from "@/app/components/ActionDialogs";

import ChoiceButtons from "@/app/components/ChoiceButtons";
import { useEffect, useState } from "react";
import styles from "./AccessManager.module.css";

type Permission = { key: string; label: string; module: string; assignable: boolean };
type Role = { id: number; name: string; keys: string[]; assignedCount: number; delegable: boolean };
type Account = { id: number; username: string; staffName: string | null; roleIds: number[]; canChangeRoles: boolean; loginDisabled: boolean; inactiveStaff: boolean };
type RoleChange = { userId: number; previousRoleId: number | null | undefined; roleId: number | null };
type Snapshot = { permissions: Permission[]; roles: Role[]; users: Account[]; canManage: boolean; canAssign: boolean; canCreateUser: boolean; canDelete: boolean; canManageLogins: boolean; staffPasswordMin: number; staff: { id: number; name: string; active: boolean; linked: boolean }[] };

async function readResult<T>(res: Response): Promise<T> {
  const value = await res.json();
  if (!res.ok) throw new Error(typeof value.error === "string" ? value.error : "Could not load access settings. Sign in again if your session expired.");
  return value as T;
}

const readSettings = () => fetch("/api/settings/access", { cache: "no-store" }).then(readResult<Snapshot>);
const control = "rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
const panel = "rounded-xl border border-black/10 bg-white p-4 sm:p-5";

export default function AccessManager() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [roleId, setRoleId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [keys, setKeys] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [newAccountRoleId, setNewAccountRoleId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [roleChange, setRoleChange] = useState<RoleChange | null>(null);
  const [resetUser, setResetUser] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    readSettings().then((value) => { if (active) setData(value); })
      .catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);

  function select(role?: Role) {
    setRoleId(role?.id ?? null);
    setName(role?.name ?? "");
    setKeys(role?.keys ?? []);
    setError("");
    setNotice("");
  }

  async function change(payload: object, success: string, reloadRole: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await fetch("/api/settings/access", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      }).then(readResult<{ roleId?: number; userId?: number }>);
      setNotice(success);
      try {
        const next = await readSettings();
        setData(next);
        if (reloadRole) {
          const updated = next.roles.find((role) => role.id === result.roleId);
          if (updated) { setRoleId(updated.id); setName(updated.name); setKeys(updated.keys); }
        }
      } catch {
        setError("The change was saved, but the list could not refresh. Reload this page before making another change.");
        setData(null);
      }
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the change."); return false; }
    finally { setBusy(false); }
  }

  const selected = data?.roles.find((role) => role.id === roleId);
  const editable = Boolean(data?.canManage && (roleId === null || selected?.delegable));
  const assignableKeys = new Set(data?.permissions.filter((permission) => permission.assignable).map((permission) => permission.key));
  const selectedCount = keys.filter((key) => assignableKeys.has(key)).length;
  const allSelected = assignableKeys.size > 0 && selectedCount === assignableKeys.size;

  function toggleAll() {
    if (!editable || busy || !assignableKeys.size) return;
    setKeys((current) => current.filter((key) => assignableKeys.has(key)).length === assignableKeys.size
      ? current.filter((key) => !assignableKeys.has(key))
      : [...new Set([...current, ...assignableKeys])]);
  }

  const staffQuery = staffSearch.trim().toLowerCase();
  const visibleAccounts = data?.users.filter((user) =>
    user.username.toLowerCase().includes(staffQuery) || user.staffName?.toLowerCase().includes(staffQuery),
  ) ?? [];
  const modules = [...new Set(data?.permissions.map((permission) => permission.module) ?? [])];

  return (
    <div className="mt-6 space-y-4">
      {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
      {notice && <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900" role="status">{notice}</p>}
      {!data && !error && <p role="status">Loading roles…</p>}
      {data?.canCreateUser && (
        <form className={panel} onSubmit={async (event) => {
          event.preventDefault();
          const element = event.currentTarget;
          const values = new FormData(element);
          const newPassword = values.get("newPassword");
          if (newPassword !== values.get("confirmPassword")) {
            setNotice("");
            setError("The two passwords do not match.");
            return;
          }
          const staffId = Number(values.get("staffId"));
          if (!staffId || newAccountRoleId === null) { setNotice(""); setError("Select a staff member and role."); return; }
          const result = await change(
            { action: "create-user", staffId, roleId: newAccountRoleId, username: values.get("username"), password: newPassword },
            "Staff login created and role assigned.",
            false,
          );
          if (result) { element.reset(); setNewAccountRoleId(null); }
        }}>
          <h2 className="text-base font-semibold">Create staff login</h2>
          <p className="mt-1 text-sm text-black/60">Choose an existing staff record and the role this login should use.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-sm font-medium">Staff
              <ChoiceButtons pickerLabel="Staff member" searchable name="staffId" defaultValue="" required disabled={busy}
                className="mt-1 block w-full rounded-lg border border-black/20 bg-white px-3 py-2">
                <option value="" disabled>Select a staff member</option>
                {data.staff.map((member) => <option key={member.id} value={member.id} disabled={member.linked || !member.active}>
                  {member.name}{!member.active ? " (inactive)" : ""}{member.linked ? " (login exists)" : ""}
                </option>)}
              </ChoiceButtons>
            </label>
            <label className="text-sm font-medium">Username
              <input name="username" required minLength={3} maxLength={64} autoCapitalize="none" autoComplete="off" spellCheck={false}
                className="mt-1 block w-full rounded-lg border border-black/20 px-3 py-2" placeholder="e.g. reception.test" disabled={busy} />
            </label>
            <label className="text-sm font-medium">Password
              <input name="newPassword" required type="password" autoComplete="new-password" minLength={data.staffPasswordMin} maxLength={72}
                className="mt-1 block w-full rounded-lg border border-black/20 px-3 py-2" disabled={busy} />
            </label>
            <label className="text-sm font-medium">Confirm password
              <input name="confirmPassword" required type="password" autoComplete="new-password" minLength={data.staffPasswordMin} maxLength={72}
                className="mt-1 block w-full rounded-lg border border-black/20 px-3 py-2" disabled={busy} />
            </label>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-medium">Role and permissions</legend>
            <div className="flex flex-wrap gap-2">
              {data.roles.filter((role) => role.delegable).map((role) =>
                <button key={role.id} type="button" disabled={busy}
                  aria-pressed={newAccountRoleId === role.id}
                  className={control + " aria-pressed:bg-black aria-pressed:text-white"}
                  onClick={() => setNewAccountRoleId(role.id)}>{role.name}</button>)}
            </div>
            {!data.roles.some((role) => role.delegable) && <p className="text-sm text-black/60">Create a role you can assign first.</p>}
            {data.roles.find((role) => role.id === newAccountRoleId)?.keys.map((key) =>
              <span className="mr-2 mt-2 inline-block rounded bg-black/5 px-2 py-1 text-xs" key={key}>
                {data.permissions.find((permission) => permission.key === key)?.label ?? key}
              </span>)}
          </fieldset>
          <button type="submit" disabled={busy || newAccountRoleId === null || !data.staff.some((member) => member.active && !member.linked)} className={control + " mt-4 bg-[#f9a800] text-black"}>Create login</button>
        </form>
      )}
      {(data?.canAssign || data?.canManageLogins) && (
        <section className={panel} aria-label="Staff logins">
          <h2 className="text-base font-semibold">Staff logins</h2>
          <p className="mt-1 text-sm text-black/60">Replace a role without changing other roles on the account.</p>
          <label className="mt-3 block text-sm font-medium">Find a staff login
            <input value={staffSearch} onChange={(event) => setStaffSearch(event.target.value)} placeholder="Staff name or username"
              className="mt-1 block w-full max-w-sm rounded-lg border border-black/20 px-3 py-2" />
          </label>
          {visibleAccounts.length === 0 && <p className="mt-3 text-sm text-black/60">{staffSearch.trim() ? "No matching logins." : "No staff logins yet."}</p>}
          <div className="mt-3 divide-y divide-black/10">
            {visibleAccounts.map((user) => {
              const currentRoles = data.roles.filter((role) => user.roleIds.includes(role.id));
              const availableRoles = data.roles.filter((role) => role.delegable && !user.roleIds.includes(role.id));
              const open = roleChange?.userId === user.id;
              const manageLogin = data.canManageLogins && user.canChangeRoles && currentRoles.length === user.roleIds.length && currentRoles.every((role) => role.delegable);
              const canReplace = user.roleIds.length === 0 || currentRoles.some((role) => role.delegable);
              const canChange = data.canAssign && user.canChangeRoles && canReplace && availableRoles.length > 0;
              const roleHelp = !user.canChangeRoles ? "You cannot change your own role."
                : !data.canAssign || !canReplace ? "You do not have permission to replace this user's current roles."
                : availableRoles.length === 0 ? "No other roles are available for this user."
                : null;
              return <div key={user.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{user.staffName ?? user.username}</p>
                    {user.staffName && <p className="break-all text-xs text-black/60">{user.username}</p>}
                    <p className="mt-1 text-xs text-black/60">Current roles: {currentRoles.map((role) => role.name).join(", ") || "None"}</p>
                    {(user.loginDisabled || user.inactiveStaff) && <p className="mt-1 text-xs font-medium text-amber-900">{user.inactiveStaff ? "Staff record inactive" : "Login disabled"}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                  {data.canAssign && <button type="button" disabled={busy} aria-expanded={open} aria-controls={"staff-role-change-" + user.id}
                    aria-label={"Change role for " + (user.staffName ?? user.username)}
                    className={control + " " + styles.raisedButton + " bg-white"}
                    onClick={() => {
                      setError("");
                      setNotice("");
                      setRoleChange(open ? null : {
                        userId: user.id,
                        previousRoleId: user.roleIds.length === 0 ? null : user.roleIds.length === 1 ? user.roleIds[0] : undefined,
                        roleId: null,
                      });
                    }}>Change role</button>}
                  {manageLogin && <>
                    <button type="button" disabled={busy} className={control + " bg-white"} onClick={() => setResetUser(resetUser === user.id ? null : user.id)}>Reset password</button>
                    <button type="button" disabled={busy} className={control + " bg-white"} onClick={async () => {
                      if (!user.loginDisabled && !(await confirmAction("Disable this login and sign the user out?", "Disable login", true))) return;
                      void change({ action: "set-login-disabled", userId: user.id, disabled: !user.loginDisabled }, user.loginDisabled ? "Login enabled." : "Login disabled.", false);
                    }}>{user.loginDisabled ? "Enable login" : "Disable login"}</button>
                  </>}
                  </div>
                </div>
                {manageLogin && resetUser === user.id && (
                  <form className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-black/10 p-3" onSubmit={async (event) => {
                    event.preventDefault();
                    if (busy) return;
                    const input = new FormData(event.currentTarget);
                    if (input.get("password") !== input.get("confirm")) { setError("The two passwords do not match."); return; }
                    if (await change({ action: "reset-login-password", userId: user.id, password: input.get("password") }, "Password reset. The user must sign in again.", false)) setResetUser(null);
                  }}>
                    <label className="text-sm font-medium">New password
                      <input name="password" type="password" autoComplete="new-password" required minLength={data.staffPasswordMin} maxLength={72} disabled={busy} className="mt-1 block rounded-lg border border-black/20 px-3 py-2" />
                    </label>
                    <label className="text-sm font-medium">Confirm password
                      <input name="confirm" type="password" autoComplete="new-password" required minLength={data.staffPasswordMin} maxLength={72} disabled={busy} className="mt-1 block rounded-lg border border-black/20 px-3 py-2" />
                    </label>
                    <button type="submit" disabled={busy} className={control + " bg-[#f9a800]"}>Save password</button>
                    <button type="button" disabled={busy} onClick={() => setResetUser(null)} className={(control) + " app-red-action"}>Cancel</button>
                  </form>
                )}
                {open && roleHelp && (
                  <div id={"staff-role-change-" + user.id} className="mt-3 rounded-lg border border-black/10 bg-black/[0.025] p-3 text-sm">
                    <p role="status">{roleHelp}</p>
                    {user.canChangeRoles && canReplace && availableRoles.length === 0 && (
                      <p className="mt-1 text-black/60">
                        {data.canManage
                          ? <><a href="#create-access-role" className="font-medium text-amber-900 underline underline-offset-2">Create another role</a>, then select it here.</>
                          : "Ask an administrator to create a role you can assign."}
                      </p>
                    )}
                  </div>
                )}
                {open && roleChange && canChange && (
                  <form id={"staff-role-change-" + user.id} className="mt-3 grid gap-3 rounded-lg border border-black/10 bg-black/[0.025] p-3"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      if (!canChange || busy || roleChange.previousRoleId === undefined || roleChange.roleId === null) return;
                      if (await change({ action: "change-assigned-role", ...roleChange }, "Staff role updated.", false)) setRoleChange(null);
                    }}>
                    {user.roleIds.length > 1 && <fieldset>
                      <legend className="mb-2 text-sm font-medium">Role to replace</legend>
                      <div className="flex flex-wrap gap-2">
                        {currentRoles.filter((role) => role.delegable).map((role) =>
                          <button key={role.id} type="button" disabled={busy} aria-pressed={roleChange.previousRoleId === role.id}
                            className={control + " bg-white aria-pressed:bg-black aria-pressed:text-white"}
                            onClick={() => setRoleChange({ ...roleChange, previousRoleId: role.id })}>{role.name}</button>)}
                      </div>
                    </fieldset>}
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">New role</legend>
                      <div className="flex flex-wrap gap-2">
                        {availableRoles.map((role) =>
                          <button key={role.id} type="button" disabled={busy} aria-pressed={roleChange.roleId === role.id}
                            className={control + " bg-white aria-pressed:bg-black aria-pressed:text-white"}
                            onClick={() => setRoleChange({ ...roleChange, roleId: role.id })}>{role.name}</button>)}
                      </div>
                    </fieldset>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy || !canChange || roleChange.previousRoleId === undefined || roleChange.roleId === null}
                        className={control + " bg-[#f9a800] text-black"}>Save role change</button>
                      <button type="button" disabled={busy} className={(control) + " app-red-action"} onClick={() => setRoleChange(null)}>Cancel</button>
                    </div>
                  </form>
                )}
              </div>;
            })}
          </div>
        </section>
      )}
      {data && (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <aside className={panel}>
            <h2 className="mb-3 font-semibold">Roles</h2>
            <div className="flex flex-wrap gap-2 lg:flex-col">
              {data.canManage && <button id="create-access-role" type="button" className={control + " scroll-mt-6"} disabled={busy} aria-pressed={roleId === null} onClick={() => select()}>+ New role</button>}
              {data.roles.map((role) => (
                <div key={role.id} className="flex items-stretch gap-1">
                  <button type="button" className={control + " flex-1 text-left aria-pressed:bg-black aria-pressed:text-white"} disabled={busy} aria-pressed={roleId === role.id} onClick={() => select(role)}>{role.name}</button>
                  {data.canDelete && <button type="button"
                    className={control + " border-red-200 text-red-700"}
                    disabled={busy || !role.delegable || role.assignedCount !== 0}
                    aria-label={"Delete role " + role.name}
                    title={role.assignedCount ? "Remove this role from all users first" : "Delete unassigned role"}
                    onClick={async () => {
                      if (!(await confirmAction(`Delete the unassigned role "${role.name}"?`, "Delete role", true))) return;
                      if (await change({ action: "delete-role", roleId: role.id }, "Role deleted.", false)) {
                        if (roleId === role.id) { setRoleId(null); setName(""); setKeys([]); }
                        if (newAccountRoleId === role.id) setNewAccountRoleId(null);
                      }
                    }}>Delete</button>}
                </div>
              ))}
              {data.roles.length === 0 && <p className="text-sm text-black/50">No custom roles yet.</p>}
            </div>
          </aside>
          <div className="space-y-4">
            {(editable || selected) && (
              <form className={panel} onSubmit={(event) => {
                event.preventDefault();
                if (editable && !busy) void change({ action: "save-role", roleId, name, keys }, "Role saved.", true);
              }}>
                <h2 className="font-semibold">{selected ? "Edit role" : "New role"}</h2>
                <label className="mt-4 block text-sm font-medium">Role name
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Reception" required maxLength={80}
                    disabled={busy || !editable} className="mt-1 block w-full max-w-sm rounded-lg border border-black/20 px-3 py-2" />
                </label>
                {editable && (
                  <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg border border-black/10 bg-black/[0.025] p-2.5">
                    <button type="button" disabled={busy || !assignableKeys.size} onClick={toggleAll}
                      className={control + " " + styles.raisedButton + " border-amber-300 bg-amber-100 text-amber-950 hover:bg-amber-200"}>
                      <span key={String(allSelected)} className={styles.selectionPop}>{allSelected ? "Clear all" : "Select all"}</span>
                    </button>
                    <span role="status" className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold tabular-nums text-black/70">
                      <span key={selectedCount} className={styles.selectionPop}>{selectedCount} of {assignableKeys.size} selected</span>
                    </span>
                  </div>
                )}
                {modules.map((module, index) => {
                  const group = data.permissions.filter((permission) => permission.module === module);
                  const groupKeys = new Set(group.filter((permission) => permission.assignable).map((permission) => permission.key));
                  const groupCount = keys.filter((key) => groupKeys.has(key)).length;
                  const titleId = "permission-group-" + index;
                  const groupControl = styles.raisedButton + " rounded-md border px-2.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

                  return <fieldset key={module} aria-labelledby={titleId} className="mt-5 min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h3 id={titleId} className="text-sm font-semibold">{module}</h3>
                      {editable && <div className="flex flex-wrap gap-2">
                        <button type="button" aria-label={"Select all " + module + " permissions"}
                          disabled={busy || groupCount === groupKeys.size}
                          className={groupControl + " border-amber-300 bg-amber-100 text-amber-950 enabled:hover:bg-amber-200"}
                          onClick={() => setKeys((current) => [...new Set([...current, ...groupKeys])])}>Select all</button>
                        <button type="button" aria-label={"Clear all " + module + " permissions"}
                          disabled={busy || groupCount === 0}
                          className={groupControl + " border-black/15 bg-white enabled:hover:bg-black/5"}
                          onClick={() => setKeys((current) => current.filter((key) => !groupKeys.has(key)))}>Clear all</button>
                      </div>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {group.map((p) => {
                        const checked = keys.includes(p.key);
                        return <button key={p.key} type="button" disabled={!editable || !p.assignable || busy}
                          aria-pressed={checked} className={control + " " + styles.raisedButton + " border-black/15 bg-white aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white"}
                          onClick={() => setKeys((current) => checked ? current.filter((key) => key !== p.key) : [...current, p.key])}>{checked ? "✓ " : ""}{p.label}</button>;
                      })}
                    </div>
                  </fieldset>;
                })}
                {editable && <button disabled={busy || !name.trim()} className={control + " mt-5 bg-[#f9a800] text-black"} type="submit">Save role</button>}
              </form>
            )}
            {selected && data.canAssign && (
              <section className={panel}>
                <h2 className="font-semibold">Assign {selected.name}</h2>
                <label className="mt-3 block text-sm font-medium">Find an existing user
                  <input value={search} onChange={(e) => setSearch(e.target.value)} className="mt-1 block w-full max-w-sm rounded-lg border border-black/20 px-3 py-2" />
                </label>
                <div className="mt-3 divide-y divide-black/10">
                  {data.users.filter((user) => user.username.toLowerCase().includes(search.trim().toLowerCase())).map((user) => {
                    const assigned = user.roleIds.includes(selected.id);
                    return <div key={user.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>{user.username}</span>
                      <button type="button" disabled={!selected.delegable || busy} className={control}
                        onClick={() => void change({ action: "set-assignment", roleId: selected.id, userId: user.id, assigned: !assigned }, assigned ? "Role removed." : "Role assigned.", false)}>{assigned ? "Remove role" : "Assign role"}</button>
                    </div>;
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
