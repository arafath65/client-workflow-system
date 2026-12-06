import { getBusinessActor } from "@/lib/business-access";
import { allowsRoute } from "@/lib/access-routes";
import { DEFAULT_COMPANY_NAME, readCompanyBrand } from "@/lib/company-profile";
import WorkspaceNav, { type NavItem } from "./WorkspaceNav";

const items: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", key: "dashboard", group: "Workspace", icon: "grid" },
  { label: "Customer Journey Overview", href: "/journey-overview", key: "journey-overview", group: "Administration", icon: "pulse" },
  { label: "Delivery", href: "/delivery", key: "delivery", group: "Operations", icon: "check" },
  { label: "Customer Follow-up", href: "/follow-ups", key: "follow-ups", group: "Workspace", icon: "chat" },
  { label: "Clients", href: "/clients", key: "clients", group: "Workspace", icon: "people" },
  { label: "Files", href: "/files", key: "files", group: "Workspace", icon: "folder" },
  { label: "Calendar", href: "/calendar", key: "calendar", group: "Workspace", icon: "calendar" },
  { label: "Workflows", href: "/workflows", key: "workflows", group: "Operations", icon: "layers" },
  { label: "Staff", href: "/staff", key: "staff", group: "Operations", icon: "people" },
  { label: "Staff Work", href: "/staff-work", key: "staff-work", group: "Operations", icon: "check" },
  { label: "Third Parties", href: "/third-parties", key: "third-parties", group: "Operations", icon: "people" },
  { label: "Finance", href: "/payments", key: "finance", group: "Operations", icon: "money" },
  { label: "Expenses", href: "/expenses", key: "expenses", group: "Operations", icon: "receipt" },
  { label: "Work Activity", href: "/reports/work-activity", key: "work-activity", group: "Operations", icon: "pulse" },
  { label: "Audit Logs", href: "/audit-logs", key: "audit-logs", group: "Administration", icon: "check" },
  { label: "Document Types", href: "/settings/document-types", key: "document-types", group: "Administration", icon: "layers" },
  { label: "Settings", href: "/settings", key: "settings", group: "Administration", icon: "gear" },
];

export default async function Navigation({ currentPage }: { currentPage: string }) {
  const actor = await getBusinessActor();
  const brand = actor ? await readCompanyBrand() : null;
  return <WorkspaceNav companyName={brand?.name ?? DEFAULT_COMPANY_NAME} logoVersion={brand?.logoVersion ?? null} currentPage={currentPage} items={actor ? items.filter(({ href }) => allowsRoute(actor, href, "GET")) : []} />;
}
