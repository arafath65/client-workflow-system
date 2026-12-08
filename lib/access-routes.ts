import type { PermissionKey } from "@/lib/access-catalog";
import { permits, type AccessActor } from "@/lib/access-policy";

type Requirement = readonly PermissionKey[] | null;
const journeyPermissions = ["followups.overview", "followups.view", "files.view"] as const satisfies readonly PermissionKey[];
const pages: Readonly<Record<string, Requirement>> = {
  "/follow-ups": ["followups.view"],
  "/journey-overview": journeyPermissions,
  "/delivery": ["files.view"],
  "/follow-ups/:id": ["followups.view"],
  "/dashboard": ["dashboard.view"],
  "/clients": [
    "clients.view"
  ],
  "/clients/:id": [
    "clients.view",
    "files.view"
  ],
  "/files": ["files.view"],
  "/files/:id": ["files.view"],
  "/workflows": [
    "workflow.templates.view"
  ],
  "/workflows/:id": [
    "workflow.templates.view"
  ],
  "/staff": [
    "staff.view"
  ],
  "/staff-work": [
    "reports.staff.view"
  ],
  "/third-parties": [
    "thirdparties.view"
  ],
  "/calendar": [
    "calendar.view"
  ],
  "/expenses": ["finance.expenses.view"],
  "/payments/receipts/:id": ["files.view", "finance.payments.view"],
  "/payments/summary/:id": ["files.view", "finance.payments.view"],
  "/payments": ["finance.overview.view"],
  "/audit-logs": [
    "audit.view"
  ],
  "/settings/document-types": [
    "catalog.view"
  ],
  "/reports/work-activity": [
    "reports.activity.view"
  ],
  "/settings/roles": [
    "settings.view", "access.roles.view"
  ],
  "/settings": ["settings.view"],
  "/access-denied": []
};
const endpoints: Readonly<Record<string, Readonly<Record<string, Requirement>>>> = {
  "/api/journey-overview/details": { GET: journeyPermissions },
  "/api/follow-ups/client-options": { "GET": ["followups.view", "followups.create", "clients.view"] },
  "/api/follow-ups": { "POST": ["followups.view", "followups.create"] },
  "/api/follow-ups/:id": { "PATCH": ["followups.view"], "DELETE": ["followups.view", "followups.delete"] },
  "/api/audit-logs": {
    "GET": [
      "audit.view"
    ]
  },
  "/api/calendar": {
    "GET": [
      "calendar.view"
    ],
    "POST": [
      "calendar.view",
      "calendar.manage"
    ]
  },
  "/api/calendar/:id": {
    "PATCH": [
      "calendar.view",
      "calendar.manage"
    ],
    "DELETE": [
      "calendar.view",
      "calendar.manage"
    ]
  },
  "/api/clients": {
    "GET": [
      "clients.view"
    ],
    "POST": [
      "clients.view",
      "clients.create"
    ]
  },
  "/api/clients/:id": {
    "PATCH": [
      "clients.view",
      "clients.edit"
    ]
  },
  "/api/document-types": {
    "GET": [
      "catalog.view"
    ],
    "POST": [
      "catalog.view",
      "catalog.manage"
    ]
  },
  "/api/document-types/:id": {
    "PATCH": [
      "catalog.view",
      "catalog.manage"
    ]
  },
  "/api/languages": {
    "GET": [
      "catalog.view"
    ],
    "POST": [
      "catalog.view",
      "catalog.manage"
    ]
  },
  "/api/languages/:id": {
    "PATCH": [
      "catalog.view",
      "catalog.manage"
    ]
  },
  "/api/expenses": {
    "GET": [
      "finance.expenses.view"
    ],
    "POST": [
      "finance.expenses.view",
      "finance.expenses.manage"
    ]
  },
  "/api/expenses/:id": {
    "PATCH": [
      "finance.expenses.view",
      "finance.expenses.manage"
    ],
    "DELETE": [
      "finance.expenses.view",
      "finance.expenses.manage"
    ]
  },
  "/api/files": {
    "GET": ["files.view"],
    "POST": [
      "files.view",
      "files.create"
    ]
  },
  "/api/files/options": { "GET": ["files.view", "files.create"] },
  "/api/files/assignable-staff": { "GET": ["files.view", "files.assign"] },
  "/api/files/next-number": {
    "GET": [
      "files.view",
      "files.create"
    ]
  },
  "/api/files/subtasks/:id/staff": {
    "PATCH": [
      "files.view",
      "files.assign"
    ]
  },
  "/files/subtasks/:id/staff": {
    "PATCH": [
      "files.view",
      "files.assign"
    ]
  },
  "/api/files/subtasks/:id/status": {
    "PATCH": [
      "files.view",
      "files.update"
    ]
  },
  "/api/files/tasks/:id": {
    "PATCH": [
      "files.view",
      "files.update"
    ]
  },
  "/api/files/tasks/:id/staff": {
    "PATCH": [
      "files.view",
      "files.assign"
    ]
  },
  "/api/files/:id/lifecycle": { "PATCH": ["files.view", "files.lifecycle.manage"] },
  "/api/files/:id/delivery": { "PATCH": ["files.view", "files.delivery.manage"] },
  "/api/files/:id/cancel": {
    "GET": [
      "files.view",
      "files.cancel"
    ],
    "POST": [
      "files.view",
      "files.cancel"
    ]
  },
  "/api/files/:id/charges": {
    "GET": [
      "files.view",
      "finance.payments.view"
    ],
    "POST": [
      "files.view",
      "finance.payments.view",
      "finance.charges.manage"
    ]
  },
  "/api/files/:id/installments": {
    "GET": [
      "files.view",
      "finance.payments.view"
    ],
    "POST": [
      "files.view",
      "finance.payments.view",
      "finance.installments.manage"
    ],
    "PATCH": [
      "files.view",
      "finance.payments.view",
      "finance.installments.manage"
    ]
  },
  "/api/files/:id/payments": {
    "GET": [
      "files.view",
      "finance.payments.view"
    ],
    "PATCH": [
      "files.view",
      "finance.payments.view"
    ],
    "POST": [
      "files.view",
      "finance.payments.view",
      "finance.payments.create"
    ]
  },
  "/api/payments/receipts/:id/download": { "GET": ["files.view", "finance.payments.view"] },
  "/api/finance/transactions": { GET: ["finance.overview.view"] },
  "/api/reports/staff-work": {
    "GET": [
      "reports.staff.view"
    ]
  },
  "/api/reports/work-activity": {
    "GET": [
      "reports.activity.view"
    ]
  },
  "/api/settings/access": {
    "GET": ["settings.view", "access.roles.view"],
    "POST": ["settings.view", "access.roles.view"]
  },
  // Signed-in staff may see the logo. Unlisted PATCH stays owner-only.
  "/api/settings/company-profile": { "GET": [] },
  "/api/settings/backup": {
    "GET": [
      "settings.view", "settings.backup"
    ]
  },
  "/api/settings/change-password": {
    "POST": ["settings.view", "settings.password.change"]
  },
  "/api/staff": {
    "GET": [
      "staff.view"
    ],
    "POST": [
      "staff.view",
      "staff.manage"
    ]
  },
  "/api/staff/:id": {
    "PATCH": [
      "staff.view",
      "staff.manage"
    ]
  },
  "/api/third-parties": {
    "GET": [
      "thirdparties.view"
    ],
    "POST": [
      "thirdparties.view",
      "thirdparties.manage"
    ]
  },
  "/api/third-parties/:id": {
    "PATCH": [
      "thirdparties.view",
      "thirdparties.manage"
    ]
  },
  "/api/workflows": {
    "GET": [
      "workflow.templates.view"
    ],
    "POST": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/:id": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/:id/steps": {
    "POST": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/:id/steps/:id": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/steps/reorder": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/steps/:id": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/steps/:id/subtasks": {
    "POST": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/subtasks/reorder": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/workflows/subtasks/:id": {
    "PATCH": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ],
    "DELETE": [
      "workflow.templates.view",
      "workflow.templates.manage"
    ]
  },
  "/api/test-db": {
    "GET": null
  }
};

function findEntry<T>(map: Readonly<Record<string,T>>, path: string): T | undefined {
  const direct = Object.prototype.hasOwnProperty.call(map,path) ? map[path] : undefined;
  if (direct !== undefined) return direct;
  const request = path.split("/");
  for (const [pattern, value] of Object.entries(map)) {
    if (!pattern.includes(":id")) continue;
    const parts = pattern.split("/");
    if (parts.length === request.length && parts.every((part, i) =>
      part === ":id" ? /^[1-9][0-9]*$/.test(request[i]) : part === request[i],
    )) return value;
  }
}

export function isBusinessApiPath(path: string) {
  return path === "/api" || path.startsWith("/api/") || path.startsWith("/files/subtasks/");
}

export function routeRequirement(rawPath: string, method: string): Requirement {
  const path = rawPath.replace(/\/+$/, "") || "/";
  const verb = method === "HEAD" ? "GET" : method;
  if (isBusinessApiPath(path)) return findEntry(endpoints,path)?.[verb] ?? null;
  return verb === "GET" ? findEntry(pages,path) ?? null : null;
}

export function allowsRoute(actor: AccessActor, path: string, method: string) {
  const required = routeRequirement(path,method);
  return actor.isOwner || (required !== null && required.every((key) => permits(actor,key) || (key === "files.update" && permits(actor, "files.update.own"))));
}
