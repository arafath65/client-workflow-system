import { permits, type AccessActor } from "@/lib/access-policy";

export function restrictedAuditModules(actor: AccessActor) {
  const excluded: string[] = [];
  if (!permits(actor, "finance.payments.view")) excluded.push("PAYMENTS", "FILES");
  if (!permits(actor, "finance.expenses.view")) excluded.push("EXPENSES");
  if (!permits(actor, "settings.backup")) excluded.push("DATABASE");
  if (!permits(actor, "followups.view")) excluded.push("FOLLOW_UPS", "FOLLOW_UP_DELIVERY");
  if (!permits(actor, "followups.view") || !permits(actor, "files.view") || !permits(actor, "finance.payments.view")) excluded.push("FOLLOW_UP_INVOICES");
  if (!permits(actor, "files.view")) excluded.push("FILE_DELIVERY", "FOLLOW_UP_DELIVERY");
  return excluded;
}
