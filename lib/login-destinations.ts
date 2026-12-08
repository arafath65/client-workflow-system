export const loginDestinations = [
  "/dashboard", "/follow-ups", "/clients", "/files", "/calendar", "/delivery",
  "/workflows", "/staff", "/staff-work", "/third-parties", "/payments", "/expenses",
  "/reports/work-activity", "/journey-overview", "/audit-logs", "/settings/document-types",
  "/settings", "/access-denied",
] as const;

export function isLoginDestination(value: unknown): value is (typeof loginDestinations)[number] {
  return typeof value === "string" && (loginDestinations as readonly string[]).includes(value);
}
