// UI and server guards use this same catalog. A new entry does not grant access.
export const permissions = {
  "followups.overview": { module: "Follow-up", label: "View Customer Journey Overview" },
  "followups.view": { module: "Follow-up", label: "View enquiries and contact history" },
  "followups.create": { module: "Follow-up", label: "Create enquiries" },
  "followups.delete": { module: "Follow-up", label: "Delete new unlinked enquiries and view deleted enquiries" },
  "followups.edit": { module: "Follow-up", label: "Edit enquiry details and status" },
  "followups.assign": { module: "Follow-up", label: "Assign enquiries to staff" },
  "followups.contact": { module: "Follow-up", label: "Schedule callbacks and log contact or notes" },
  "followups.convert": { module: "Follow-up", label: "Convert accepted enquiries to job files" },
  "access.roles.view": { module: "Access", label: "View roles" },
  "access.roles.delete": { module: "Access", label: "Delete unassigned roles" },
  "access.roles.manage": { module: "Access", label: "Create and edit roles" },
  "access.users.manage": { module: "Access", label: "Enable, disable and reset staff logins" },
  "access.users.create": { module: "Access", label: "Create staff logins" },
  "access.roles.assign": { module: "Access", label: "Assign roles to users" },
  "clients.view": { module: "Clients", label: "View clients" },
  "clients.create": { module: "Clients", label: "Create clients" },
  "clients.edit": { module: "Clients", label: "Edit clients" },
  "files.view": { module: "Files", label: "View job files" },
  "files.create": { module: "Files", label: "Create job files" },
  "workflow.templates.view": { module: "Workflows", label: "View workflow templates" },
  "workflow.templates.manage": { module: "Workflows", label: "Manage workflow templates" },
  "finance.overview.view": { module: "Finance Overview", label: "View Finance page" },
  "finance.payments.view": { module: "Job File Payments", label: "View job-file payments" },
  "finance.payments.create": { module: "Job File Payments", label: "Record payments" },
  "finance.payments.refund": { module: "Job File Payments", label: "Refund payments" },
  "dashboard.view": { module: "Dashboard", label: "View dashboard totals" },
  "files.update.own": { module: "Files", label: "Update only assigned workflow tasks" },
  "files.update": { module: "Files", label: "Update workflow tasks" },
  "files.assign": { module: "Files", label: "Assign workflow staff" },
  "files.lifecycle.manage": { module: "Files", label: "Start work and close settled job files" },
  "files.delivery.manage": { module: "Files", label: "Mark jobs ready and confirm delivery" },
  "files.cancel": { module: "Files", label: "Cancel a job file" },
  "finance.payments.reverse": { module: "Job File Payments", label: "Reverse payments" },
  "finance.charges.manage": { module: "Job File Payments", label: "Add file charges" },
  "finance.installments.manage": { module: "Job File Payments", label: "Manage installments" },
  "finance.expenses.view": { module: "Expenses", label: "View expenses" },
  "finance.expenses.manage": { module: "Expenses", label: "Manage expenses" },
  "calendar.view": { module: "Calendar", label: "View calendar" },
  "calendar.manage": { module: "Calendar", label: "Manage calendar" },
  "catalog.view": { module: "Catalog", label: "View document types and languages" },
  "catalog.manage": { module: "Catalog", label: "Manage document types and languages" },
  "staff.view": { module: "Staff", label: "View staff directory" },
  "staff.manage": { module: "Staff", label: "Manage staff directory" },
  "thirdparties.view": { module: "Third Parties", label: "View third parties" },
  "thirdparties.manage": { module: "Third Parties", label: "Manage third parties" },
  "reports.staff.view": { module: "Reports", label: "View staff work reports" },
  "reports.activity.view": { module: "Reports", label: "View workflow activity" },
  "audit.view": { module: "Administration", label: "View audit logs" },
  "settings.view": { module: "Settings", label: "View Settings page" },
  "settings.password.change": { module: "Settings", label: "Change own password" },
  "settings.backup": { module: "Settings", label: "Download database backup" },
} as const;

export type PermissionKey = keyof typeof permissions;

export function isPermissionKey(value: string): value is PermissionKey {
  return Object.prototype.hasOwnProperty.call(permissions, value);
}

export function listPermissions() {
  return (Object.keys(permissions) as PermissionKey[]).map((key) => ({
    key, ...permissions[key],
  }));
}

export function normalizeRoleName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFKC").trim().replace(/\s+/gu, " ");
  const nameKey = name.toLowerCase();
  if (!name || name.length > 80 || nameKey.length > 120 || /[\p{Cc}\p{Cf}]/u.test(name)) {
    return null;
  }
  return { name, nameKey };
}
