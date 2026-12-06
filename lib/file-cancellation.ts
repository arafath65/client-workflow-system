import type { Prisma } from "@/generated/prisma/client";

// Use the same rule to show the action and to guard the write.
export const cancellableFileWhere = {
  status: { in: ["OPEN", "ON_HOLD"] },
  completedAt: null,
  closedAt: null,
  cancelledAt: null,
  deliveryReadyAt: null,
  deliveredOn: null,
  payments: { none: { amount: { gt: 0 } } },
  fileWorkflows: {
    none: {
      OR: [
        { status: { not: "NOT_STARTED" } },
        { startedAt: { not: null } },
        { completedAt: { not: null } },
        { documents: { some: { OR: [
          { status: { not: "NOT_STARTED" } },
          { startedAt: { not: null } },
          { completedAt: { not: null } },
        ] } } },
        { tasks: { some: { OR: [
          { status: { not: "PENDING" } },
          { startedAt: { not: null } },
          { completedAt: { not: null } },
          { history: { some: { newStatus: { in: ["ACTIVE", "ON_HOLD", "COMPLETED"] } } } },
          { subTasks: { some: { OR: [
            { status: { not: "PENDING" } },
            { startedAt: { not: null } },
            { completedAt: { not: null } },
          ] } } },
        ] } } },
      ],
    },
  },
} satisfies Prisma.ClientFileWhereInput;
