import type { Prisma } from "@/generated/prisma/client";

export const clientFileFilterLabels = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export type ClientFileFilterStatus = keyof typeof clientFileFilterLabels;

export const openFileWhere = {
  status: { in: ["OPEN", "COMPLETED"] },
  closedAt: null,
} satisfies Prisma.ClientFileWhereInput;

export const completedFileWhere = {
  status: "COMPLETED",
  closedAt: { not: null },
} satisfies Prisma.ClientFileWhereInput;

export function clientFileStatusWhere(status: ClientFileFilterStatus): Prisma.ClientFileWhereInput {
  if (status === "OPEN") return openFileWhere;
  if (status === "COMPLETED") return completedFileWhere;
  return { status };
}

export function getFileStatusBadge(file: {
  status: "OPEN" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  closedAt: Date | null;
  deliveredOn: Date | null;
}) {
  const open = "bg-sky-100 text-sky-800";
  switch (file.status) {
    case "CANCELLED":
      return { label: "Cancelled", tone: "bg-red-100 text-red-700" };
    case "COMPLETED":
      if (file.closedAt) return { label: "Completed", tone: "bg-green-100 text-green-700" };
      return { label: file.deliveredOn ? "Delivered · Open" : "Work done · Open", tone: open };
    case "IN_PROGRESS":
      return { label: "In Progress", tone: "bg-blue-100 text-blue-700" };
    case "ON_HOLD":
      return { label: "On Hold", tone: "bg-amber-100 text-amber-800" };
    default:
      return { label: "Open", tone: open };
  }
}
