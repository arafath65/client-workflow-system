# A&I GLOBAL CLIENT WORKFLOW SYSTEM — MASTER PROJECT RECORD

**Technical handover, business-rules reference and continuation baseline**  
**Last updated:** 6 December 2026
**Customer / product:** A&I Global — Client Workflow System  
**Application identity:** A&I Global Workflow System  
**Current runtime:** Next.js, React, TypeScript, Prisma, MySQL and Docker Compose (hosted web)
**Current release branch:** `aiglobal-online-followups`

> **Purpose.** This is the durable master record for continuing the A&I Global Client Workflow System in a new ChatGPT conversation. It is intended to retain the product's business rules, technical architecture, database structure, routes, reports, payment behavior, implementation history, customer decisions, test evidence, defects, release process and outstanding work. It must be updated after each meaningful customer change or development milestone.
>
> **Evidence discipline.** This document combines (1) the Prisma schema snapshot shared on 19 November 2026, (2) the package/build information captured in the project files, and (3) later implementation and test confirmations from the project conversations through 22 November 2026. The current Windows working tree was not directly mounted and inspected while this document was prepared. Therefore, the 19 November schema and September package/build snapshots are identified as snapshots, while later changes are identified as conversation-confirmed. Before modifying code or applying a migration, inspect the current local files and reconcile them with this record. Unknowns are intentionally marked as unknown.

---

## Current release and handover - 6 December 2026

**Start here for current behavior.** The numbered November record below is preserved as historical context. When it disagrees with this section, use the December release notes and verify the active source before editing.

### Release baseline

- Active development and deployment branch: `aiglobal-online-followups`. The product runs as a responsive Next.js web app. Electron installer scripts and files remain in the repository for historical compatibility, but are not part of the hosted release.
- App release: `46eab96` (follow-up, Workflow, finance and receipts). Deployment release: `6438587` (isolated Docker deployment, first-owner setup and persistent logo storage). The deployed image was built from the deployment release. A documentation commit does not by itself redeploy the app.
- Active sources of truth: `package.json`, `prisma/schema.prisma`, `prisma/migrations/`, `app/` and `lib/`. The 19 November schema snapshot below is not a current schema dump.
- App version recorded in the release package: 1.0.1. The hosted stack uses Next.js 16, React 19, TypeScript, Prisma 7, MySQL 8.4 and Docker Compose. Consult the lockfile and image tags for exact dependency revisions.

### Customer Follow-up and Clients

- Follow-up is for enquiries, not execution of job steps. Capture a new lead or find an existing client with search-as-you-type. Phone can prefill WhatsApp without overwriting later manual edits; callback dates use the Sri Lanka office day.
- Main filters: **Open Enquiries**, **Call Today**, **Overdue Calls**, **Quote Sent**, **Waiting for Reply**, **Ready to Transfer**, **Declined**, **Upcoming Calls**, **Deleted enquiries**. Call filters use the callback date; quote/invoice actions record sending and do not send external messages automatically.
- Compact enquiry cards expand for details. The owner saves when selected. Contact method, outcome and optional notes use one contact form, with one WhatsApp option. Marking a scheduled callback complete clears its reminder, not the enquiry. The back link on View Enquiry returns to Customer Follow-up.
- Mistaken enquiries may be deleted only when eligible: still new and not linked to a client or job, subject to the action's history checks. The app asks for confirmation, retains an audit trail and lists deleted entries separately. Use Closed for enquiries whose history must remain active in the record.
- Accepted enquiries transfer to Clients, reusing the existing client where appropriate. Keep multiple service enquiries under one client, with jobs created from the relevant service card. The generic New File button was removed from Client View to avoid ambiguity. Service and workflow are carried into the conversion form.
- Client Files defaults to Open and also offers In Progress, Completed and Cancelled. The status column and compact View action use the same lifecycle rules as the Files list and job header.

### Job files, workflows and delivery

- Tracking and pricing follow the saved workflow settings. Visa templates were set to Standard in the tested configuration; Standard uses the workflow rate without the extra documents/languages picker. Document-based workflows such as Translation can contain multiple document rows, with configured document/language rates. This is not a blanket restriction on document-based non-Translation services. Check the production template inventory separately.
- An advance of any positive amount is sufficient once cleared; there is no mandatory 80% or 100% threshold. The first eligible cleared payment starts an open job and activates its initial workflow steps. Pending payments do not start work; later instalments do not restart it. Protected workflow actions show in-app warnings.
- Keep work completion, delivery, payment and file closure separate. **Mark ready for delivery** queues a job for handover; it does not mark it delivered. The delivery form records the staff member and handover date, or courier reference where applicable.
- Delivery can be recorded with an outstanding balance after confirmation showing total, paid and outstanding. The file then remains **Delivered · Open**. No role can close it until the balance reaches zero. Completed filters require actual closure, not just workflow completion, and the header follows the same rule.
- Cancel is an in-app confirmation for eligible files only. It is blocked if there is a positive payment on record, work has started, or the file has reached later lifecycle states. The older cancellation/settlement notes below do not override the current eligibility checks.
- UI conventions: compact responsive cards, dark-green headers, light-grey backgrounds, yellow Edit/Create actions where configured, green View/Complete actions, and red-filled destructive actions. Use in-app confirmation dialogs rather than native browser prompts. Amount fields should not change from mouse-wheel or arrow-key increments.

### Payments, expenses, receipts and reports

- **Receive Payment** and **Add Extra Charge** open separate dialogs. Receive Payment defaults to the current date and Bank Transfer. Extra charge quantity and unit amount are explicitly entered rather than incremented by wheel or arrow keys.
- File expenses are linked to the relevant job and also appear in the main Expenses ledger. They do not change the customer's balance. The file's Total Paid, Total Expenses and Profit cards respect financial permissions; profit reflects net payments received less file expenses.
- Refund records money returned; Reverse corrects a payment entry and does not itself send money. Both are permission-controlled and use in-app actions. Keep the audit and payment history.
- Finance has billed, received, outstanding, expenses and profit summaries. Expenses include refunds for this dashboard and profit subtracts them once from gross cleared receipts. Date-range controls drive the income/expense comparison chart. Expenses remains a separate sidebar module.
- Settings → Company Profile provides name, address, phone, WhatsApp, email, website and logo. Sidebar branding reads saved values; new uploads use persistent storage. A receipt snapshots its branding so later changes do not rewrite old receipts.
- A newly cleared payment gets its own receipt. Pending payments do not; this release does not retroactively generate receipts for all older payments. Payment History can reopen a receipt at the same number or combine selected payments into a printable **Payment Summary** with received, refunded and net totals. A summary is not a new receipt.
- **Download Receipt** saves a PDF. **Send WhatsApp** downloads it and opens the saved client chat when available; staff attach and send it manually. No attachment or message is sent automatically. Staff Work and Work Activity PDF/report history remain separate.

### Access, audit and Customer Journey

- Staff have individual accounts linked to staff records. Manage named roles and action grants in Settings; new permissions can appear in the catalog without automatically assigning them to existing roles. The server, not just the UI, checks access. Keep owner access separate from day-to-day staff accounts.
- Current source requires a 12-character hosted staff password; the four-character rule only applies to local loopback development. Do not infer production policy from older local tests. Company settings and financial details require the corresponding permissions.
- Customer Journey groups services and historical files under the same client. Pages contain 20 customer groups, with oldest/latest ordering. Search spans stages; cards expand on demand and show the service timeline only as far as recorded progress. Stage details open in an in-app dialog.
- For future audits, check both the role matrix and write endpoints. Logged-out redirect tests are not a substitute for verifying each staff role against its assigned actions.

### Hosting, operations and handover

- See [Workflow Docker deployment](docs/workflow-docker-deploy.md) for versioned setup. The reverse proxy serves HTTPS; the app and its database were first validated privately before adding the public route. The Workflow app, MySQL, secrets and persistent uploads stay isolated from the Gym stack. No public MySQL port is required.
- The existing SSH-only phpMyAdmin has a server selector for Gym and Workflow. Each is a separate MySQL server with its own credentials. The proposed consolidation was not performed. Additional Workflow databases can be provisioned on the Workflow server with a dedicated app user per database. Do not give customers VPS, phpMyAdmin or MySQL access.
- Production observations: application and MySQL containers became healthy, Prisma migrations completed, private owner sign-in passed, and the public login returned HTTPS 200. An owner sign-in and logo upload were confirmed in the normal desktop browser; the same logo appeared in the sidebar. Unauthenticated Files, Settings and Follow-up redirected to sign-in.
- During the DNS transition, a normal browser could still reach the previous host while Incognito and mobile reached the app. The operator's normal browser recovered; two public resolvers matched the new deployment at recheck. Before distributing the link to all staff, have the customer manager sign in from a normal browser on their office connection. An old-host directory listing is not evidence that Workflow needs redeployment.
- The operator began handover. Customer acceptance, nominated accounts/permissions, and confirmation of a restorable off-host backup and ongoing support arrangements were not recorded as complete. Run the demo with test data only: enquiry → job → cleared advance → receipt → delivery with outstanding balance → settlement and closure. Confirm the manager can repeat it and a staff user cannot access restricted settings.
- Keep production connection details, credentials, signing keys, database dumps, staff names and customer records outside public documentation and version control. Confirm the active branch and stage only intended files before publishing.

---

## 1. Project Overview and Objectives

The A&I Global Client Workflow System is a desktop-oriented business application for managing client records, service files, configurable workflows, staff assignments, document-based work, payments, collections, expenses, calendar events and operational reporting.

The system is developed as a Next.js application and packaged for Windows desktop use with Electron. The application runtime is packaged with the desktop installer. The MySQL database is configured separately and must be reachable by the installed application; the available package configuration does not show a bundled MySQL server.

### 1.1 Main product objectives

- Maintain clients and their service files in one system.
- Support automatically generated file numbers and manually supplied/custom file numbers.
- Define reusable workflow templates, ordered workflow steps and child subtasks.
- Assign work to staff at template, workflow, step or subtask level where supported.
- Track file-level, workflow-level, step-level and subtask-level progress independently where the domain requires it.
- Support both standard workflow tracking and document-based workflow tracking.
- Configure master document types and available languages, with document/language pricing.
- Preserve prices agreed for an existing client file even if master prices change later.
- Record file charges, client payments, installment schedules, payment allocations and refunds.
- Keep workflow progress separate from financial/payment status.
- Track expenses and calendar events.
- Maintain audit history for important user actions.
- Produce staff work reports and a date-based Work Activity report, including downloadable PDF output.
- Run as a Windows desktop application through Electron while retaining the Next.js application and API routes.

### 1.2 Customer-facing business area

The app is branded as **A&I Global** and the desktop product name is **A&I Global Workflow System**. The company label in UI/reporting includes “A&I Global”; the package author is recorded as “A&I Global”.

### 1.3 Current boundary

The project is a single-business workflow application in the available schema and route records. No confirmed multi-tenant/organization model, branch model, or multi-company authorization model appears in the November Prisma schema snapshot. Do not introduce tenancy assumptions without a customer requirement and an approved data/security design.

---

## 2. Technology Stack and Development Environment

### 2.1 Frontend and application framework

- Next.js **16.3.5** (confirmed in captured build output and package files).
- React **19.2.8** in the captured package snapshot.
- TypeScript **5.x** in the captured package snapshot.
- Tailwind CSS **4.x** in the captured package snapshot.
- Next.js App Router (`app/` directory).
- Turbopack was used by the captured Next.js build.

### 2.2 Database and ORM

- MySQL is the database provider in the Prisma schema.
- Prisma ORM **7.10.0** in the captured package snapshot.
- `@prisma/client` **7.10.0** in the captured package snapshot.
- `@prisma/adapter-mariadb` **7.10.0-compatible package line** is present in the captured package snapshot.
- Prisma schema path: `prisma/schema.prisma` (confirmed through the project structure and Prisma migration history).
- A `prisma.config.ts`/runtime connection configuration may be used under Prisma 7; inspect the current file and `.env` rather than assuming the connection string is declared in the schema.

### 2.3 Server-side libraries and utilities

Captured package dependencies include:

- `bcryptjs` — password hashing.
- `dotenv` — environment configuration.
- `pdfkit` — server-side PDF creation.
- `tsx` — TypeScript execution utility.
- `@prisma/adapter-mariadb` and `@prisma/client` — Prisma database adapter/client.

### 2.4 Electron desktop packaging

- Electron **44.4.5** in the captured package snapshot/build log.
- `electron-builder` **26.15.3** in the captured package snapshot/build log.
- Windows NSIS installer target, x64 architecture.
- Desktop entry point: `electron/main.cjs`.
- Desktop preparation script: `scripts/prepare-desktop.cjs`.
- Build output directory: `release/`.

### 2.5 Operating environment and project paths

Known project path from build logs and the latest project continuation context:

```text
<local-workspace>\client-workflow-system
```

The exact active path on the user's machine must be re-confirmed if the work moves to another computer. Do not assume that a copied project folder, older ZIP, or installed desktop copy contains the latest source.

### 2.6 Runtime and timezone

- A captured desktop build ran on Windows with Node.js **v24.21.0** at that time. Re-check with `node -v` before depending on this exact version.
- The report implementation uses `Asia/Colombo` as its timezone constant in the captured code/patch context.
- Finance/date filtering also uses Colombo-local date helpers in the captured UI. Preserve consistent local date interpretation across pages, APIs, reports and PDF output.

### 2.7 Package scripts recorded in `package.json`

```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint",
  "desktop": "electron .",
  "desktop:prepare": "npm run build && node scripts/prepare-desktop.cjs",
  "desktop:dist": "npm run desktop:prepare && electron-builder --win"
}
```

The package snapshot also had a `postinstall` script for Prisma skills synchronization. Always inspect the live `package.json` before relying on the script list or dependency versions.

---

## 3. High-Level Application Architecture

### 3.1 Logical architecture

```text
Windows User
    |
    v
A&I Global Workflow System (Electron desktop shell)
    |
    +-- Electron main process
    |      - Starts the packaged Next.js server
    |      - Waits for the local server to become available
    |      - Opens the application window
    |
    +-- Packaged Next.js standalone runtime
           - React / Next.js UI
           - App Router pages
           - Route Handlers under app/api
           - Authentication/session handling
           - Prisma Client / adapter
                   |
                   v
             MySQL database
             - users / staff / clients
             - client files / workflows / documents
             - tasks / subtasks / history
             - charges / payments / refunds / installments
             - expenses / calendar / audit / reporting activity
```

### 3.2 Important architecture boundary

Electron is the desktop host and packages the Next.js application runtime. It does not replace the Next.js API routes or Prisma data layer. The exact database host (local MySQL, LAN MySQL or hosted MySQL) is determined by the live runtime configuration and deployment plan; it must not be guessed from the fact that the app is installed on Windows.

### 3.3 Database dependency

The installer configuration includes the Electron runtime, packaged Next.js runtime and application icon. No MySQL server installer or embedded database server is listed in the captured `extraResources`. Therefore:

- A MySQL service must exist separately.
- The app must have valid database connection configuration at runtime.
- The MySQL server must be reachable from the computer running the application.
- Database credentials must remain outside Git and out of this master document.
- A desktop install succeeding does not by itself prove database connectivity or a successful login.

### 3.4 Main application flow

```text
Login
  -> Dashboard
      -> Clients
      -> Files
          -> Client File Details
              -> Workflow(s)
                  -> Document(s), where document-based tracking applies
                      -> Workflow Steps
                          -> Subtasks
              -> Charges
              -> Payments / Installments / Refunds
      -> Workflows (template configuration)
      -> Staff
      -> Staff Work (legacy/earlier work view)
      -> Work Activity report
      -> Payments / Finance
      -> Calendar
      -> Third Parties
      -> Document Types / Languages
      -> Audit Logs
      -> Settings / Backup / Password
```

This diagram represents the feature map and the model relationships documented in the available records. It does not imply that every UI action or edge case has had end-to-end acceptance testing.

---

## 4. Product Modules and Screen Inventory

The following pages were observed in build output and/or confirmed through later project work. The current route tree should be checked before changing navigation.

| Module | Known page route | Purpose / known behavior | State in latest project context |
|---|---|---|---|
| Login | `/login` | User sign-in | Existing page/API flow |
| Dashboard | `/dashboard` | Application overview | Existing page; full current widget details should be verified |
| Clients | `/clients` | Client listing and management | Existing module |
| Client detail | `/clients/[id]` | Client details and related records/files | Existing module |
| Files | `/files` | Client-file listing, filters and pagination | Pagination improvements reported completed |
| File detail | `/files/[id]` | File details, workflows, documents and finance-related records | Existing module; current details depend on active source |
| Workflow templates | `/workflows` | Workflow template listing/configuration | Existing module |
| Workflow template detail | `/workflows/[id]` | Steps, subtasks and template editing | Existing module |
| Staff | `/staff` | Staff directory and management | Existing module |
| Staff Work | `/staff-work` | Earlier staff-work view/report area | Exists in captured build route list; distinguish from newer Work Activity report |
| Work Activity | `/reports/work-activity` | Custom date-range activity report, staff filter and PDF export | Added later; user confirmed page loaded and lint/build passed after refinements |
| Payments | `/payments` | Finance/payment dashboard | Existing page; pagination/filter improvements reported |
| Calendar | `/calendar` | Calendar events | Existing module |
| Third Parties | `/third-parties` | Third-party directory | Existing module |
| Document Types | `/settings/document-types` | Document types, language availability and pricing | Pagination/filtering improvements reported |
| Settings | `/settings` | Application settings, including password/backup functions | Existing module |
| Audit Logs | `/audit-logs` | Audit history | Pagination improvements reported |

### 4.1 Page inventory caveat

The captured route list was generated in September 2026. Pages added after that build—including `/reports/work-activity`—are not necessarily present in that historical build output. Later page and API changes supersede the older route snapshot. Run `npm run build` and inspect the active `app/` directory for the definitive current route inventory.

---

## 5. Core Business Entities and Concepts

### 5.1 User versus Staff

`User` and `Staff` are separate database models and serve different purposes:

- `User` represents the login account (`username`, `passwordHash`). It is used for authentication, expenses created by a login user and generic audit-log attribution.
- `Staff` represents the employee/person to whom work can be assigned. It has a name, contact information, position and active/inactive flag.

Never assume a `userId` is the same as a `staffId`. A login account may be different from the staff record assigned to a workflow step. Reports must keep the acting login user and assigned staff distinct where both are available.

### 5.2 Client

A client can have multiple client files. Client name and WhatsApp number are indexed in the schema snapshot. The client record has an active/inactive status flag.

### 5.3 Client File

A client file is an individual service case/work item for a client. It can have:

- A unique file number.
- A system-generated or custom file-number type.
- A title and optional description.
- A file-level lifecycle status.
- An optional third-party association.
- One or more workflows.
- Charges, payments, installments and calendar events.
- Cancellation fields and settlement metadata.

A client may therefore have more than one file over time. Do not collapse client-level identity and file-level service history into a single record.

### 5.4 Third Party

A third party is a separate master record with name, optional WhatsApp and active/inactive status. A client file can optionally refer to one third party.

### 5.5 Workflow Template, Step and Subtask

A workflow template defines a reusable service process. It contains ordered steps. Each step can have child subtasks. Template/step/subtask master records can hold default staff assignments; an actual client file uses execution records that store the current progress and actual assignment.

### 5.6 Standard versus document-based tracking

The November Prisma snapshot has `WorkflowTrackingMode`:

- `STANDARD`: one workflow instance has one set of execution steps/tasks.
- `DOCUMENT_BASED`: each selected document in the client workflow receives its own independent copy of the workflow steps and subtasks.

The document-based mode is important for translation and document-processing work where a client file may contain several documents and each document must advance independently.

### 5.7 Pricing snapshot principle

The schema comments and fields explicitly establish a price-snapshot approach:

- Master workflow/document pricing is the current default.
- At client-file creation, the applicable agreed amount is copied into the client workflow/document record.
- Changing a master price later must not silently change the price already agreed for existing client files.
- Overall workflow discount and final amount are stored separately from the master defaults.

Preserve snapshot values when updating prices or recalculating totals. Repricing existing client work must be an intentional business operation, not an accidental side effect of editing a master record.

---

## 6. Database Structure — Prisma Schema Snapshot (19 November 2026)

**Snapshot source:** the Prisma schema text shared on 19 November 2026, 819 lines, including the `WorkflowActivityLog` model. The current local schema may include changes made after that date. Use `prisma/schema.prisma` from the active working tree as the final source of truth before creating or running migrations.

### 6.1 Models and mapped MySQL tables

| Prisma model | MySQL table | Main responsibility |
|---|---|---|
| `User` | `users` | Login accounts |
| `Staff` | `staff` | Staff/person master records and assignment links |
| `Client` | `clients` | Client master records |
| `ClientFile` | `client_files` | Individual service files/cases |
| `WorkflowTemplate` | `workflow_templates` | Reusable workflow templates |
| `WorkflowStep` | `workflow_steps` | Ordered steps inside a template |
| `WorkflowSubTask` | `workflow_sub_tasks` | Reusable subtasks under a workflow step |
| `FileWorkflow` | `file_workflows` | Workflow instance attached to a client file |
| `DocumentType` | `document_types` | Reusable document-type catalog |
| `Language` | `languages` | Reusable language catalog |
| `DocumentTypeLanguage` | `document_type_languages` | Document/language price and availability mapping |
| `FileWorkflowDocument` | `file_workflow_documents` | A selected document inside a client workflow |
| `WorkflowTask` | `workflow_tasks` | Execution record for a workflow step |
| `FileWorkflowSubTask` | `file_workflow_sub_tasks` | Execution record for a subtask |
| `TaskHistory` | `task_history` | Status transition history for workflow tasks |
| `FileCharge` | `file_charges` | Additional file-level charges |
| `Expense` | `expenses` | Business expense entries |
| `Payment` | `payments` | Payment transactions against a file |
| `PaymentRefund` | `payment_refunds` | Refund transaction records against a payment |
| `PaymentInstallment` | `payment_installments` | Amounts due/paid in installment schedules |
| `PaymentAllocation` | `payment_allocations` | Allocation of payment amounts to installments |
| `CalendarEvent` | `calendar_events` | Events, deadlines and appointments |
| `ThirdParty` | `third_parties` | Third-party master records |
| `FileNumberSequence` | `file_number_sequences` | System file-number sequence counter |
| `AuditLog` | `audit_logs` | Generic user action audit events |
| `WorkflowActivityLog` | `workflow_activity_logs` | Snapshot-based step/subtask activity history for Work Activity reporting |

### 6.2 `User` — `users`

Confirmed fields in the 19 November schema snapshot:

- `id` — auto-increment primary key.
- `username` — unique login username.
- `passwordHash` — stored password hash.
- `createdAt`, `updatedAt` — timestamps.
- Relations: `expenses`, `auditLogs`.

No role, permission, email or staff foreign-key field is present in this schema snapshot. Do not claim that application-level RBAC exists based on this model.

### 6.3 `Staff` — `staff`

Fields:

- `id`, `name`, `phone?`, `email?`, `position?`, `status` (Boolean, default true), `createdAt`, `updatedAt`.
- Relations to workflow templates, template steps, template subtasks, actual workflow tasks, actual file subtasks and calendar events.
- Indexes: `name`, `status`.

The model supports a staff directory and employee assignments. It is not the authentication table.

### 6.4 `Client` — `clients`

Fields:

- `id`, `name`, `whatsapp?`, `status` (Boolean, default true), `createdAt`, `updatedAt`.
- One-to-many relation to `ClientFile`.
- Indexes: `name`, `whatsapp`, `status`.

### 6.5 `ClientFile` — `client_files`

Fields from the snapshot:

- `id`, `clientId`, `thirdPartyId?`.
- `fileNumber` — unique.
- `fileNumberType` — `SYSTEM` or `CUSTOM`; default `SYSTEM`.
- `title`, `description?`.
- `status` — `FileStatus`, default `OPEN`.
- `openedAt`, `completedAt?`.
- `cancelledAt?`, `cancellationReason?`.
- `cancellationSettlement?` — optional `FileCancellationSettlement`.
- `cancellationSettlementAmount?` — Decimal(12,2).
- `cancellationTransferTargetFileId?` — optional reference value for a transfer target; the schema snapshot does not define a Prisma relation for this field.
- `createdAt`, `updatedAt`.

Relations:

- `client` → `Client`, cascade delete.
- `thirdParty?` → `ThirdParty`, set null on delete.
- collections: `fileWorkflows`, `charges`, `payments`, `installments`, `calendarEvents`.

Indexes: `clientId`, `thirdPartyId`, `status`, `fileNumber`.

### 6.6 `WorkflowTemplate` — `workflow_templates`

Fields:

- `id`, `name`, `description?`, `defaultStaffId?`.
- `trackingMode` — `WorkflowTrackingMode`, default `STANDARD`.
- `documentTypeId?` — optional base document type for document-based workflows.
- `baseAmount` — Decimal(12,2), default 0; retained for standard workflows.
- `status` — Boolean, default true.
- `createdAt`, `updatedAt`.

Relations:

- `defaultStaff?` → `Staff`, set null on delete.
- `documentType?` → `DocumentType`, set null on delete.
- `steps`, `fileWorkflows`.

Indexes: `name`, `status`, `defaultStaffId`, `trackingMode`, `documentTypeId`.

### 6.7 `WorkflowStep` — `workflow_steps`

Fields:

- `id`, `workflowTemplateId`, `stepNumber`, `title`, `description?`, `defaultStaffId?`.
- `status` — Boolean, default true.
- `createdAt`, `updatedAt`.

Rules/relations:

- Unique (`workflowTemplateId`, `stepNumber`).
- Belongs to `WorkflowTemplate`.
- Optional `defaultStaff` → `Staff`, set null on delete.
- Has execution `tasks` and template `subTasks`.

### 6.8 `WorkflowSubTask` — `workflow_sub_tasks`

Fields:

- `id`, `workflowStepId`, `subTaskNumber`, `title`, `description?` (Text), `defaultStaffId?`.
- `status` — Boolean, default true.
- `createdAt`, `updatedAt`.

Rules/relations:

- Unique (`workflowStepId`, `subTaskNumber`).
- Belongs to a `WorkflowStep`, cascade delete.
- Optional default staff, set null on delete.
- Has actual `FileWorkflowSubTask` execution records.

### 6.9 `FileWorkflow` — `file_workflows`

Fields:

- `id`, `clientFileId`, `workflowTemplateId`, `assignedStaffId?`.
- `status` — `WorkflowStatus`, default `NOT_STARTED`.
- `baseAmount` — Decimal(12,2), default 0.
- `quantity` — integer, default 1.
- `discountAmount` — Decimal(12,2), default 0.
- `finalAmount` — Decimal(12,2), default 0.
- `startedAt?`, `completedAt?`, `createdAt`, `updatedAt`.

Relations:

- Belongs to `ClientFile` (cascade on file delete) and `WorkflowTemplate`.
- Optional responsible staff relation to `Staff`, set null on staff delete.
- Has `tasks`, `documents`, `payments`, `installments`.

Indexes: `clientFileId`, `workflowTemplateId`, `assignedStaffId`, `status`.

### 6.10 Document type and language master tables

#### `DocumentType` — `document_types`

- `id`, unique `name`, `description?`, `defaultAmount` Decimal(12,2) default 0, `status` Boolean default true, `createdAt`, `updatedAt`.
- Relations to language mappings, file documents and workflows that use this as their base document type.

#### `Language` — `languages`

- `id`, unique `name`, `status` Boolean default true, `createdAt`, `updatedAt`.
- Relations to document type mappings and file documents.

#### `DocumentTypeLanguage` — `document_type_languages`

- Composite primary key: (`documentTypeId`, `languageId`).
- `price` — Decimal(12,2).
- `createdAt`, `updatedAt`.
- Document type relation cascades on delete; language relation restricts delete.

The model provides an explicit price for each document type/language combination. The default document-type amount and the language-specific price must not be confused.

### 6.11 `FileWorkflowDocument` — `file_workflow_documents`

Fields:

- `id`, `fileWorkflowId`, `documentTypeId`.
- `languageId?`, `languageName?` — nullable for historical records created before language support.
- `documentName` — snapshot/display label.
- `baseAmount`, `discountAmount`, `finalAmount` — Decimal(12,2) price snapshots.
- `status` — `WorkflowStatus`, default `NOT_STARTED`.
- `sortOrder` — integer, default 0.
- `startedAt?`, `completedAt?`, `createdAt`, `updatedAt`.

Relations:

- Belongs to `FileWorkflow`, cascade on workflow delete.
- Belongs to `DocumentType`, restrict delete.
- Optional `Language`, set null on language delete.
- Has its own `WorkflowTask` records.

A document can therefore retain its own status, ordering, language snapshot, price snapshot and independently tracked task set.

### 6.12 `WorkflowTask` — `workflow_tasks`

Fields:

- `id`, `fileWorkflowId`, `workflowStepId`, `fileWorkflowDocumentId?`.
- `assignedStaffId?`.
- `status` — `TaskStatus`, default `PENDING`.
- `remarks?`, `startedAt?`, `completedAt?`, `createdAt`, `updatedAt`.

Relations:

- Belongs to a `FileWorkflow` (cascade delete).
- Belongs to a `WorkflowStep`.
- Optional `FileWorkflowDocument` (cascade delete when its document is deleted).
- Optional assigned staff (`SetNull` on staff deletion).
- Has `TaskHistory` and `FileWorkflowSubTask` children.

Indexes: `fileWorkflowId`, `workflowStepId`, `fileWorkflowDocumentId`, `assignedStaffId`, `status`.

### 6.13 `FileWorkflowSubTask` — `file_workflow_sub_tasks`

Fields:

- `id`, `workflowTaskId`, `workflowSubTaskId`, `assignedStaffId?`.
- `status` — `TaskStatus`, default `PENDING`.
- `remarks?`, `startedAt?`, `completedAt?`, `createdAt`, `updatedAt`.

Rules/relations:

- Unique (`workflowTaskId`, `workflowSubTaskId`).
- Belongs to `WorkflowTask`, cascade delete.
- Belongs to the template `WorkflowSubTask`, restrict delete.
- Optional actual assignee → `Staff`, set null on staff deletion.

This is the per-file execution record; `WorkflowSubTask` is the reusable template definition. Do not update a template subtask to represent one client's progress.

### 6.14 `TaskHistory` — `task_history`

Fields:

- `id`, `workflowTaskId`.
- `oldStatus?`, `newStatus` — `TaskStatus`.
- `remarks?`, `changedAt` default now.
- Belongs to `WorkflowTask`.
- Indexes on `workflowTaskId` and `changedAt`.

The November schema snapshot does not define a separate `FileWorkflowSubTaskHistory` model. The later `WorkflowActivityLog` model is a separate activity/reporting structure and should not be casually substituted for task history.

### 6.15 Financial models

#### `FileCharge` — `file_charges`

- `id`, `clientFileId`, `description`.
- `quantity` default 1.
- `unitAmount`, `totalAmount` — Decimal(12,2).
- `createdAt`, `updatedAt`.
- Belongs to `ClientFile`.

#### `Payment` — `payments`

- `id`, `clientFileId`.
- `amount` — Decimal(12,2).
- `paymentMethod` — `PaymentMethod`.
- `status` — `PaymentStatus`, default `CLEARED` in the 19 November snapshot.
- `referenceNo?`, `remarks?`.
- `paidAt` default now, `createdAt`, `updatedAt`.
- Belongs to `ClientFile`.
- Optional `fileWorkflowId` → `FileWorkflow`, set null on workflow deletion.
- Has installments, refunds and allocations.

#### `PaymentRefund` — `payment_refunds`

- `id`, `paymentId`.
- `amount` — Decimal(12,2).
- `reason` — Text, required.
- `refundedAt` default now, `createdAt` default now.
- Payment relation uses `onDelete: Restrict`.
- Indexes: `paymentId`, `refundedAt`.

#### `PaymentInstallment` — `payment_installments`

- `id`, `paymentId?`, `clientFileId`, `fileWorkflowId?`.
- `dueDate?`.
- `amount` — Decimal(12,2).
- `status` — `InstallmentStatus`, default `PENDING`.
- `remarks?`, `createdAt`, `updatedAt`.
- Optional relation to a `Payment`; required relation to `ClientFile`; optional relation to `FileWorkflow`.
- Has `PaymentAllocation` records.

#### `PaymentAllocation` — `payment_allocations`

- `id`, `paymentId`, `installmentId`.
- `amount` — Decimal(12,2).
- `createdAt`.
- Both parent relations cascade on delete.

This model records which portion of a payment is applied to which installment. A payment may need to be split across installments; payment amount and installment amount must not be duplicated into multiple paid totals.

#### `Expense` — `expenses`

- `id`, `expenseDate`, `category`, `description`.
- `amount` — Decimal(12,2).
- `paymentMethod` — `PaymentMethod`, default `CASH`.
- `referenceNo?`, `remarks?`.
- `createdByUserId`, `createdAt`, `updatedAt`.
- `createdBy` → `User`.
- Indexes on expense date, category, payment method and creator.

### 6.16 Calendar, third party and file numbering

#### `CalendarEvent` — `calendar_events`

- `id`, `title`, `description?`, `startAt`, `endAt?`, `clientFileId?`, `staffId?`.
- `status` — `CalendarEventStatus`, default `SCHEDULED`.
- `createdAt`, `updatedAt`.
- Optional `ClientFile` and `Staff` relations.

#### `ThirdParty` — `third_parties`

- `id`, `name`, `whatsapp?`, `status` Boolean default true, `createdAt`, `updatedAt`.
- Has client files.

#### `FileNumberSequence` — `file_number_sequences`

- `id` — primary key default 1 (not auto-increment).
- `nextNumber` default 1.
- `createdAt`, `updatedAt`.

The sequence row is a counter/coordination record. Do not reset it casually in a production database.

### 6.17 Audit and activity models

#### `AuditLog` — `audit_logs`

- `id`, `userId`, `module`, `action`.
- `entity?`, `entityId?`, `description`.
- `metadata?` as Text.
- `createdAt` default now.
- `user` relation → `User`, `onDelete: Restrict`.
- Indexes: `userId`, `module`, `action`, `entity`, `createdAt`.

#### `WorkflowActivityLog` — `workflow_activity_logs`

Fields in the 19 November schema snapshot:

- `id`.
- `clientFileId`, `fileWorkflowId`.
- Optional `workflowTaskId`, `fileWorkflowSubTaskId`, `fileWorkflowDocumentId`.
- `staffId?` — assigned staff attached to the step/subtask.
- `actorUserId?` — login account that recorded the event.
- `staffName?`, `actorUsername?` — snapshots.
- `activityType` — string with documented values `WORKFLOW_STEP` or `SUBTASK`.
- `action` — string with documented values `COMPLETED`, `REOPENED`, `RESET`.
- Snapshot values: `fileNumber`, `clientName`, `workflowName`, `stepNumber`, `stepTitle`, optional `subTaskNumber`, optional `subTaskTitle`.
- `remarks?`, `createdAt`.
- Indexes on date, staff/date, activity type/action/date, client file/date, task and subtask IDs.

The model intentionally stores identifying text snapshots so old reports remain understandable even when clients, files, workflows, steps, subtasks or staff are renamed or deactivated. The IDs in this model are scalar fields in the supplied schema; do not assume Prisma relations exist unless the current schema confirms them.

### 6.18 Enums confirmed in the 19 November schema snapshot

| Enum | Values |
|---|---|
| `FileCancellationSettlement` | `NO_PAYMENT`, `REFUND_PAID`, `NON_REFUNDABLE`, `TRANSFER_CREDIT` |
| `FileStatus` | `OPEN`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `CANCELLED` |
| `FileNumberType` | `SYSTEM`, `CUSTOM` |
| `WorkflowTrackingMode` | `STANDARD`, `DOCUMENT_BASED` |
| `WorkflowStatus` | `NOT_STARTED`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `CANCELLED` |
| `TaskStatus` | `PENDING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `CANCELLED` |
| `PaymentMethod` | `CASH`, `CARD`, `BANK_TRANSFER`, `CHEQUE` |
| `PaymentStatus` | `PENDING`, `CLEARED`, `CANCELLED`, `REFUNDED`, `RETURNED`, `BOUNCED` |
| `InstallmentStatus` | `PENDING`, `PARTIALLY_PAID`, `PAID`, `CANCELLED` |
| `CalendarEventStatus` | `SCHEDULED`, `COMPLETED`, `CANCELLED` |

**Schema-version warning:** later conversation work included partial-refund behavior and explicit separation of workflow progress from payment status. The enum above is the 19 November snapshot and may not capture all later code/schema changes. Inspect the active schema and migration history before making any decision based on the exact current enum values.

---

## 7. Status and Lifecycle Rules

The system has several separate status dimensions. They must not be merged into one universal status field.

### 7.1 Client status

`Client.status` is a Boolean active/inactive flag. It is not a workflow or payment status.

### 7.2 File status

The schema snapshot defines:

- `OPEN`
- `IN_PROGRESS`
- `ON_HOLD`
- `COMPLETED`
- `CANCELLED`

The file status describes the overall service case. It should not be automatically changed merely because one payment is cleared or refunded.

### 7.3 Workflow status

The schema snapshot defines:

- `NOT_STARTED`
- `IN_PROGRESS`
- `ON_HOLD`
- `COMPLETED`
- `CANCELLED`

The workflow status describes work progress for one workflow instance or document. It is distinct from file status and financial status.

### 7.4 Task and subtask status

The schema snapshot defines:

- `PENDING`
- `ACTIVE`
- `ON_HOLD`
- `COMPLETED`
- `CANCELLED`

A workflow task is an execution instance of a template step. A file subtask is an execution instance of a template subtask. The parent-child relationship must remain visible in UI and reports.

### 7.5 Payment status

The 19 November Prisma snapshot defines:

- `PENDING`
- `CLEARED`
- `CANCELLED`
- `REFUNDED`
- `RETURNED`
- `BOUNCED`

This is the payment transaction state, not the service-work state.

### 7.6 Installment status

- `PENDING`
- `PARTIALLY_PAID`
- `PAID`
- `CANCELLED`

This describes the settlement of one installment amount. It is not the same as the parent payment's lifecycle.

### 7.7 Non-negotiable separation rule

A recent implementation request explicitly emphasized separating workflow progress from payment status. Keep these concepts independent:

- Workflow can be in progress even when payment has been fully received.
- Workflow can be completed while an unpaid balance remains, subject to customer policy.
- A payment can be refunded or returned without rewriting historical workflow progress.
- A cancelled file requires an explicit cancellation settlement decision; it must not be inferred solely from payment status.

Any customer request that changes these rules must be recorded as a deliberate business-rule change with examples and acceptance tests.

---

## 8. File Creation, Numbering and Cancellation

### 8.1 File numbering

- `fileNumber` is unique.
- `fileNumberType` distinguishes system-generated (`SYSTEM`) from manually supplied (`CUSTOM`) numbers.
- `FileNumberSequence` maintains the next number.
- Captured API routes included `/api/files/next-number`.

For any file-number generation change, preserve uniqueness under concurrent creation. Avoid generating numbers only in the browser. Confirm whether the current local implementation uses a database transaction/row lock when updating the sequence.

### 8.2 Cancellation fields

The November schema snapshot has:

- `cancelledAt`.
- `cancellationReason`.
- `cancellationSettlement`.
- `cancellationSettlementAmount`.
- `cancellationTransferTargetFileId`.

Settlement choices are:

- `NO_PAYMENT` — file has no amount to settle.
- `REFUND_PAID` — settlement indicates a refund was paid.
- `NON_REFUNDABLE` — paid amount is not refunded.
- `TRANSFER_CREDIT` — amount is transferred as credit to another file.

These labels are documented by enum values, but full accounting rules (which transaction is created, how the refund or transfer is linked, what limits apply and how reversals work) must be checked against the current cancellation controller and the customer's approved policy. Do not assume the enum alone implements complete refund or transfer accounting.

### 8.3 Restore and reopen behavior

The captured build output contained `/api/files/[id]/cancel`. A complete current restore endpoint was not confirmed in the captured route list. Check the current `app/api/files` tree before assuming there is a restore operation or endpoint.

---

## 9. Workflow Template and Execution Rules

### 9.1 Template hierarchy

```text
WorkflowTemplate
   |
   +-- WorkflowStep (stepNumber, title, description, defaultStaff)
          |
          +-- WorkflowSubTask (subTaskNumber, title, description, defaultStaff)
```

### 9.2 Client-file execution hierarchy — standard mode

```text
ClientFile
   |
   +-- FileWorkflow
          |
          +-- WorkflowTask (one execution record per template step)
                 |
                 +-- FileWorkflowSubTask (one execution record per template subtask)
```

### 9.3 Client-file execution hierarchy — document-based mode

```text
ClientFile
   |
   +-- FileWorkflow (trackingMode = DOCUMENT_BASED)
          |
          +-- FileWorkflowDocument A
          |      +-- WorkflowTask copies for document A
          |             +-- FileWorkflowSubTask children
          |
          +-- FileWorkflowDocument B
          |      +-- WorkflowTask copies for document B
          |             +-- FileWorkflowSubTask children
          |
          +-- FileWorkflowDocument C ...
```

Each document is expected to have independent progress and its own copy of the workflow steps/subtasks.

### 9.4 Assignment levels

The schema supports:

- Default staff on a workflow template.
- Default staff on a workflow step.
- Default staff on a template subtask.
- Responsible staff on a `FileWorkflow`.
- Assigned staff on an actual `WorkflowTask`.
- Assigned staff on an actual `FileWorkflowSubTask`.

Do not overwrite template defaults when changing an assignee on one client's file. The actual execution record is the correct place for a per-file assignment.

### 9.5 Completion history and timestamps

- `WorkflowTask` and `FileWorkflowSubTask` have `startedAt`, `completedAt`, `status`, remarks and timestamps.
- `TaskHistory` stores workflow-task status changes.
- `WorkflowActivityLog` separately captures activity types/actions needed by Work Activity reporting.
- A status transition to `COMPLETED` should set the completion timestamp; reopening/resetting should clear or otherwise correctly revise the active completion timestamp while preserving an event record in activity history.

The most recent code changes and task-specific transition semantics must be checked in the active controllers before modifying this behavior. Do not remove historical activity rows when clearing a current `completedAt` field.

### 9.6 Subtask nesting in reporting/UI

A recent Work Activity refinement required subtasks to appear directly underneath their parent workflow step in both the report page and the generated PDF. The display must show the actual subtask title, not only an ordinal or a generic label. Do not render the generic text “Subtask auto-completed when its workflow step was completed” as if it were a real subtask title or meaningful task activity.

---

## 10. Document Types, Languages and Document-Based Pricing

### 10.1 Master catalogs

- `DocumentType` defines the reusable document category (examples in the schema comments include Birth Certificate, Marriage Certificate, Degree Certificate and Passport).
- `Language` defines reusable languages.
- `DocumentTypeLanguage` maps each document type to an available language and its configured price.

### 10.2 Document instance

`FileWorkflowDocument` is the document selected for a particular client's workflow. It stores:

- Document type ID.
- Optional language ID and language-name snapshot.
- Document-name snapshot.
- Price snapshot fields (`baseAmount`, `discountAmount`, `finalAmount`).
- Status and sort order.
- Its own task collection.

### 10.3 Pricing behavior

The November schema comments describe:

- `DocumentType.defaultAmount` as a master/default price.
- `DocumentTypeLanguage.price` as a specific language price.
- For document-based workflows, document/language pricing is used instead of the standard workflow template base amount.
- The selected amount is copied into the file document as a snapshot.
- The overall file/workflow discount is stored at the `FileWorkflow` level in the supplied schema comments/fields.

Before changing document-based pricing, test at minimum:

1. One document with one language.
2. Multiple documents under one client file.
3. Different language prices for the same document type.
4. A master price change after a client file already exists.
5. A workflow-level discount.
6. A newly added document after a previous document was completed.

### 10.4 Historical compatibility

The nullable `languageId` and `languageName` fields are explicitly present to allow records created before language support to remain readable. Do not make these required without a migration/backfill and historical-data plan.

---

## 11. Payments, Collections and Financial Rules

### 11.1 Main financial records

The model structure separates:

- Workflow/service pricing (`WorkflowTemplate`, `FileWorkflow`, `DocumentType`, `DocumentTypeLanguage`, `FileWorkflowDocument`).
- Additional charges (`FileCharge`).
- Payment transactions (`Payment`).
- Refund transactions (`PaymentRefund`).
- Installment schedule rows (`PaymentInstallment`).
- Payment-to-installment allocation (`PaymentAllocation`).
- Expenses (`Expense`).

### 11.2 Payment methods in the schema snapshot

- `CASH`
- `CARD`
- `BANK_TRANSFER`
- `CHEQUE`

### 11.3 Payment transaction versus installment

A payment is an amount received/recorded for a client file. An installment is an amount expected to be settled against a client file or workflow. `PaymentAllocation` links the amount from a payment to an installment.

Never add both the full payment amount and the same allocation amounts into a financial total. The allocation is a distribution of the payment, not a second payment.

### 11.4 Recent partial-refund change

Later project conversations (after the 19 November schema snapshot) confirmed that partial-refund functionality was among the recent changes made to the Client Workflow System.

What is confirmed at this handover level:

- Refunds are represented by `PaymentRefund` records in the schema snapshot.
- Each refund belongs to a payment and has an amount, reason and refund timestamp.
- Partial-refund behavior was discussed as a recent implementation change.

What still needs exact source verification:

- Whether multiple partial refunds are allowed against one payment.
- The guard preventing the cumulative refund from exceeding the refundable amount.
- How payment status is recalculated after a partial versus full refund.
- Whether refund amounts are included in total paid, net collections, outstanding balance and finance chart values.
- Whether the refund updates installments/allocations or only the payment ledger.
- Whether refund records can be edited/deleted, or only reversed by a compensating transaction.
- Whether a separate `PARTIALLY_REFUNDED` state or computed refund state was added after the schema snapshot.

Do not infer these details from the presence of the `PaymentRefund` table. Inspect the latest refund API, server actions and current Prisma schema before patching financial calculations.

### 11.5 Separate workflow state from payment state

A recent user-requested change explicitly separates workflow status from payment status. This must remain a mandatory product rule. Financial state must not be used as a hidden proxy for work state, and work completion must not overwrite the payment transaction status.

### 11.6 Payments dashboard

The captured Payments page included:

- Date-range filters and named date-range presets.
- Status and search filters.
- Summary cards for Total Billed, Total Paid, Total Due and Total Clients.
- A monthly payment growth chart based on cleared payments received during the current year.
- Client summary rows ordered by outstanding due and client name.
- LKR formatting helpers in the captured UI (`formatLkr`).

The captured summary descriptions distinguished:

- Total Billed: files opened in the selected range.
- Total Paid: cleared payments received in the selected range.
- Total Due: current outstanding on selected files.
- Total Clients: clients with files in the selected range.

A September 2026 snapshot is not proof of the exact November behavior. Later finance-page pagination and filtering changes were reported complete. Re-check the live page/API for its current formulas and status options before making financial changes.

### 11.7 Payment/finance calculations — required safety checks

For any payment, refund or report modification, verify and write explicit formulas for:

- Gross billed amount.
- Discounts and waivers, if supported in current source.
- Net amount payable.
- Payments received/cleared in period.
- Refunds paid in period.
- Net cash/collection figure.
- Outstanding balance as of now.
- Installment remaining amount.
- Amount transferred as credit, if cancellation transfer is used.

The exact customer-approved accounting definitions must be followed. Do not silently change whether a report is cash-basis, billed-file-date-basis or current-outstanding-balance-basis.

---

## 12. Work Activity and Staff Work Reporting

### 12.1 Two different reporting areas

The project records include an older `/staff-work` page and `/api/reports/staff-work` endpoint, and a later `/reports/work-activity` report backed by `WorkflowActivityLog`.

Do not merge these routes or treat them as interchangeable without checking their source. The older staff-work endpoint was captured before the newer activity-log reporting feature.

### 12.2 Work Activity page and report

Known page route:

```text
/reports/work-activity
```

Known API route/source path:

```text
app/api/reports/work-activity/route.ts
```

Known page source path:

```text
app/reports/work-activity/page.tsx
```

The report work requested/implemented includes:

- Custom `from` and `to` date range.
- Staff selector supporting all staff or one selected staff member.
- A report of workflow-step and subtask activity.
- PDF export.
- A company-branded PDF header with logo at the left and company/report text beside it.
- Subtasks displayed beneath their parent main workflow step in the page and PDF.
- Actual subtask title displayed, rather than a generic “Subtask 1” label alone.
- Removal of the misleading generic auto-completion text mentioned in Section 9.6.

### 12.3 Activity record semantics

`WorkflowActivityLog` records:

- `activityType`: `WORKFLOW_STEP` or `SUBTASK`.
- `action`: `COMPLETED`, `REOPENED` or `RESET`.
- A timestamp (`createdAt`).
- The assigned staff ID/name separately from the login user ID/username that performed the action.
- Snapshot labels for file number, client name, workflow name, step number/title and optional subtask number/title.

This allows historic activity to be queried by the date the action was recorded and still rendered with readable names after master records are renamed.

### 12.4 PDF layout decisions

The PDF header refinement places a company logo in a white tile at the top-left. Text beside it identifies A&I Global and the report title, with date range and staff selection displayed in the header. The report uses PDFKit and an A4 page format in the captured patch code.

The selected logo file must be a supported raster image (PNG/JPG/JPEG) for the PDFKit code path in the stored installer script. The current actual logo path must be checked in the active `public/` directory.

### 12.5 Date input warning and page validation

A console warning was encountered for a controlled input with a `value` prop but no `onChange`. The user applied a patch changing date input props to use `defaultValue` for the report's `from` and `to` inputs. Do not revert this change blindly. Re-check the current component state model if date controls are later made interactive.

### 12.6 Latest Work Activity validation evidence

Reported outcomes from the recent project continuation:

- The user applied the Work Activity patches.
- The app returned `GET /staff-work 200` and `GET /reports/work-activity 200` in the observed local test.
- The logo, hierarchy and actual-subtask-title refinements were installed through PowerShell scripts/patches.
- The user confirmed lint and build succeeded after the subtask-detail changes.

Not yet established by the available handover evidence:

- Full validation of every report filter against a large production dataset.
- PDF visual inspection across page breaks, long names and many subtasks.
- Exact boundary-date/time tests around Colombo midnight.
- Whether all activity actions and both selected-staff/all-staff scopes have been verified with real records.

---

## 13. Audit and Data History

### 13.1 Generic audit log

`AuditLog` stores the acting `User`, module, action, optional entity and entity ID, description, optional text metadata and timestamp.

### 13.2 Workflow activity log

`WorkflowActivityLog` has a specialized purpose: date-driven reporting of step/subtask completion, reopening and resets. It stores staff and actor information separately and preserves text snapshots.

### 13.3 Do not mix audit purposes

- `AuditLog` is the general application audit trail.
- `TaskHistory` is a workflow-task status transition history structure.
- `WorkflowActivityLog` is a specialized activity/reporting record for staff work activity.

A feature requiring a business audit event should not rely solely on the current visible status field. A feature requiring a staff completion report should use the correct activity rows, not attempt to reconstruct every historic completion from a status that may later have been reset.

### 13.4 Audit coverage to preserve

At minimum, verify audit coverage for:

- Login/logout and security-relevant account activity.
- Client create/update/deactivate.
- File create/update/cancel/restore/settlement.
- Workflow-template, step and subtask changes.
- File workflow progress, step/subtask complete/reopen/reset and staff reassignment.
- Document type/language/pricing changes.
- Payment creation/status changes, refunds, installment adjustments and allocations.
- Expense changes.
- Calendar event changes.
- Settings and backup operations.

This is a coverage checklist. The schema having an `AuditLog` table does not prove that every action is currently writing an audit record.

---

## 14. Authentication, Session and Authorization

### 14.1 Login routes and session evidence

Captured API routes:

- `POST /api/auth/login`
- `POST /api/auth/logout`

The newer Work Activity route reads the `session_user` cookie, parses it as a positive integer user ID and returns `401 Unauthorized` when the cookie is missing or invalid. This is direct evidence that at least that API route is session-protected.

### 14.2 Password handling

The captured package contains `bcryptjs`. The `User` model stores `passwordHash`; plaintext passwords must never be stored. Never commit `.env`, live database credentials, session secrets or password material.

### 14.3 Authorization evidence gap

The supplied Prisma schema snapshot has no `Role`, `Permission`, `UserRole` or permission-mapping models. Therefore, this document does not assert that configurable RBAC exists. If staff-level or module-level permissions are required by the customer, first inspect the current UI and route handlers, then design the data model and enforcement consistently.

### 14.4 Security rules for continued development

- Protect each private page and every mutating/read API route server-side.
- Never rely only on hiding a button in React.
- Validate session identity in server code.
- Validate ownership/relationships before any mutation using an ID from request input.
- Use Prisma parameterized queries and safe update patterns.
- Preserve audit history for sensitive mutations.
- Do not include secrets in logs, report PDFs or client-visible error messages.

---

## 15. API Route Inventory

The following list is based on a September 2026 build output, with later Work Activity and recent implementation updates added from the project conversation. It is a useful route map, not a guarantee that every route still has the same method, request body or access control today.

### 15.1 Authentication

| Method | Path | Known purpose |
|---|---|---|
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout/session clear |

### 15.2 Clients

| Path | Known purpose |
|---|---|
| `/api/clients` | Client collection/list/create operations |
| `/api/clients/[id]` | Client-specific operations |

Exact HTTP methods and current validation must be checked in the active route files.

### 15.3 Files

Captured routes:

| Path | Known purpose |
|---|---|
| `/api/files` | Client-file collection operations |
| `/api/files/next-number` | Next file-number lookup/generation support |
| `/api/files/[id]/cancel` | File cancellation |
| `/api/files/[id]/charges` | File-level charge operations |
| `/api/files/[id]/installments` | Installment operations |
| `/api/files/[id]/payments` | Payment operations |

Later payment/refund work may have introduced nested or additional routes not present in this old build log. Inspect `app/api/files/` for the current refund/payment endpoints rather than inventing route names.

### 15.4 Workflow templates and steps

Captured routes:

| Path | Known purpose |
|---|---|
| `/api/workflows` | Workflow template collection |
| `/api/workflows/[id]` | Workflow template detail/update/delete actions |
| `/api/workflows/[id]/steps` | Step collection for a template |
| `/api/workflows/[id]/steps/[stepId]` | Specific step operations |
| `/api/workflows/steps/[stepId]` | Step-specific operations |
| `/api/workflows/steps/[stepId]/subtasks` | Subtask collection for a step |
| `/api/workflows/steps/reorder` | Step ordering |
| `/api/workflows/subtasks/[subTaskId]` | Subtask-specific operations |
| `/api/workflows/subtasks/reorder` | Subtask ordering |

### 15.5 File workflow execution

Captured routes:

| Path | Known purpose |
|---|---|
| `/api/files/tasks/[taskId]` | Workflow-task detail/status operations |
| `/api/files/tasks/[taskId]/staff` | Assign/unassign staff to a workflow task |
| `/api/files/subtasks/[subTaskId]/staff` | Assign/unassign staff to a file subtask |
| `/api/files/subtasks/[subTaskId]/status` | Change file-subtask status |

The current task-status route may include additional action behavior. Inspect the actual route before applying changes to status handling.

### 15.6 Staff, third parties, documents, expenses and calendar

| Path | Known purpose |
|---|---|
| `/api/staff` | Staff collection |
| `/api/staff/[id]` | Staff-specific operations |
| `/api/third-parties` | Third-party collection |
| `/api/third-parties/[id]` | Third-party-specific operations |
| `/api/document-types` | Document-type collection |
| `/api/document-types/[id]` | Document-type-specific operations |
| `/api/expenses` | Expense collection |
| `/api/expenses/[id]` | Expense-specific operations |
| `/api/calendar` | Calendar event collection |
| `/api/calendar/[id]` | Calendar-event-specific operations |

### 15.7 Reports, audit and settings

| Path | Known purpose |
|---|---|
| `/api/reports/staff-work` | Earlier staff work report data/PDF route |
| `/api/reports/work-activity` | Newer date-range Work Activity report API |
| `/api/settings/backup` | Database/application backup support |
| `/api/settings/change-password` | Password change |
| `/api/test-db` | Database test/diagnostic route |

The current Audit Logs page `/audit-logs` exists. Its exact API path was not fully established by the September build route excerpt and should be verified from the current source.

---

## 16. UI, Pagination and Interaction Improvements Reported Later

Later project continuation updates (November 2026) reported the following modifications:

- Files page pagination improvements.
- Date fields/filters improvements on relevant pages.
- Audit Logs pagination improvements.
- Finance/Payments page pagination improvements.
- Document Types page pagination and filtering work.
- Work Activity date-range/staff filters and PDF output.
- PDF logo placement and text/header alignment.
- Work Activity subtasks nested beneath the matching parent step.
- Work Activity report now displays actual subtask titles rather than generic labels.
- Misleading generic auto-completion explanatory text removed from the report display.

The exact page/component filenames for every pagination change were not included in the latest handover context. Search the active `app/` directory for page components and shared pagination controls before creating new components or duplicating existing behavior.

---

## 17. Electron Desktop Packaging and Installer

### 17.1 Captured package identity

The later captured `package-final.json` contained:

| Setting | Value |
|---|---|
| `name` | `client-workflow-system` |
| `version` | `1.0.0` in that package snapshot |
| `main` | `electron/main.cjs` |
| `appId` | `com.aiglobal.clientworkflow` |
| `productName` | `A&I Global Workflow System` |
| `executableName` | `AIGlobalWorkflowSystem` |
| Output directory | `release` |
| Windows target | NSIS, x64 |
| Installer artifact name | `A&I Global Workflow System Setup ${version}.${ext}` |
| Author | `A&I Global` |
| Description | `Client Workflow Management System` |

The earlier 27 September build log used version `0.1.0`. A later package snapshot used version `1.0.0`; always read the current `package.json` to determine the real installer filename/version.

### 17.2 NSIS options in the package snapshot

- `oneClick: false` — interactive installer.
- `allowToChangeInstallationDirectory: true`.
- Desktop shortcut enabled.
- Start Menu shortcut enabled.
- Shortcut name: `A&I Global Workflow System`.
- `deleteAppDataOnUninstall: false` — do not automatically delete app data on uninstall.

### 17.3 Resources included by captured config

- `electron/**/*`.
- `package.json`.
- `desktop-runtime` copied to `resources/next`.
- Electron logo/icon copied to resources and used for the Windows installer.

No MySQL server is listed as an included resource.

### 17.4 Build procedure

From the project root in PowerShell:

```powershell
npm install
npx prisma generate
npm run lint
npm run build
npm run desktop:dist
```

Run only the commands needed based on changed files and dependencies, but for a customer release, a clean dependency install, Prisma generation, lint, production build and full desktop distribution build are recommended.

### 17.5 Expected output

```text
release\A&I Global Workflow System Setup <current-package-version>.exe
```

Also inspect:

```text
release\win-unpacked\AIGlobalWorkflowSystem.exe
```

Do not report a successful installer until `npm run desktop:dist` exits successfully and the generated installer is actually tested.

### 17.6 Historical packaging problems

An earlier 27 September desktop build compiled and generated the installer, but launching the unpacked executable failed because the packaged Next.js runtime could not resolve the `next` module (`MODULE_NOT_FOUND`). The log showed repeated server readiness failures against `127.0.0.1:3000`. A later package configuration introduced a `desktop-runtime` resource copied into `resources/next`; this is a later packaging approach and should be preserved unless current source review proves a safer replacement.

A separate later user-reported issue occurred in an installed executable: text fields inside tabs could not be clicked/typed, while the login page worked. The user later reported that the app at the office was working after pulling the project there. Treat the reported office success as positive evidence, but test the final installer again after all customer modifications. Do not assume an earlier installer test covers later UI changes.

### 17.7 Release smoke test

On a clean target computer or clean Windows user profile:

1. Install the generated NSIS installer.
2. Launch from Start Menu and desktop shortcut.
3. Confirm the local Next.js server starts and the window loads.
4. Confirm the database is reachable.
5. Sign in and sign out.
6. Navigate across every main module.
7. Click/type into controls inside tabs, dialogs, filters and forms.
8. Create or edit a safe test record.
9. Test payments and report PDF generation using test data.
10. Close and reopen the app; confirm persisted data remains.
11. Confirm there is no stale process/port conflict after closing the window.
12. Record installer filename, version, build date and test machine.

---

## 18. Environment Variables, Configuration and Secrets

The application has an `.env` file in the project build context. The exact current variable names and values were not captured in the handover source. Inspect `.env.example`, `prisma.config.ts`, current Prisma client setup and the runtime database connection code before changing database configuration.

Security rules:

- Never paste database passwords, auth secrets, encryption keys or production connection strings into ChatGPT or this master document.
- Never commit `.env`.
- Keep a safe `.env.example` with placeholder values only.
- Ensure the Electron packaged runtime can access the required environment configuration securely.
- Do not assume a development `.env` file is automatically copied into the desktop installer or safely provisioned on a customer PC.
- If the customer uses a remote MySQL host, enforce network restrictions, strong credentials, backups and encrypted connections as appropriate.

---

## 19. Backup, Data Reset and Database Maintenance

### 19.1 Backup capability

A captured API route exists at `/api/settings/backup`. The exact current backup format, destination, schedule and restore procedure were not fully inspected in the available handover material. Verify that a backup is restorable, not merely that a backup file is created.

### 19.2 November 2026 data reset request

The user requested clearing operational/test data while keeping master data. The agreed keep-list from the schema context was:

- `users`
- `staff`
- `third_parties`
- `workflow_templates`
- `workflow_steps`
- `workflow_sub_tasks`
- `document_types`
- `languages`
- `document_type_languages`

The operational data intended for deletion/reset was:

- `clients`
- `client_files`
- `file_workflows`
- `file_workflow_documents`
- `workflow_tasks`
- `file_workflow_sub_tasks`
- `task_history`
- `workflow_activity_logs`
- `payment_allocations`
- `payment_refunds`
- `payment_installments`
- `payments`
- `file_charges`
- `expenses`
- `calendar_events`
- `audit_logs`
- `file_number_sequences` (then re-seed with `id = 1`, `nextNumber = 1`)

This is a record of the requested reset plan, not proof that the data was successfully deleted.

### 19.3 Safe update mode error

The SQL execution encountered MySQL error **1175** because safe update mode blocked a `DELETE` without a key-column `WHERE` clause. The suggested session-level workaround was:

```sql
SET SQL_SAFE_UPDATES = 0;
```

Then rerun the reviewed cleanup SQL in the same MySQL Workbench session and restore safe update mode afterward:

```sql
SET SQL_SAFE_UPDATES = 1;
SET FOREIGN_KEY_CHECKS = 1;
```

The user had not yet confirmed in the available conversation context that the full cleanup completed successfully. Query row counts and the sequence table before assuming the database is clean.

### 19.4 Dangerous-operation safeguards

- Take a verified backup first.
- Confirm the selected database name before running deletes.
- Confirm the keep-list against the current local Prisma schema.
- Disable foreign-key checks only in a controlled session and ensure every dependent operational table is deliberately handled.
- Restore `FOREIGN_KEY_CHECKS` and `SQL_SAFE_UPDATES` even when a script fails.
- Verify that master records remain intact.
- Do not run a reset script against a production/customer database unless explicitly authorized and backed up.

---

## 20. Errors, Fixes and Development History

### 20.1 Electron package could not locate `next`

**Observed:** the 27 September packaged executable failed with `Cannot find module 'next'` from `resources/next/server.js`; the server never opened port 3000.  
**Later direction:** package preparation creates a standalone runtime and places the prepared desktop runtime in the Electron resources as `resources/next`.  
**Current action:** preserve and validate the current `desktop:prepare`/`prepare-desktop.cjs` approach. Do not revert to copying only the Electron shell and package manifest.

### 20.2 Installed tab text fields were not interactive

**Observed:** user reported text inputs inside tabs could not be focused/typed in one installed EXE, while login worked. Later the user reported the office version was working.  
**Current action:** include tab/dialog input interaction in the final installer smoke test after every release.

### 20.3 Date input controlled/uncontrolled warning

**Observed:** console warning for a date input with a controlled `value` and no `onChange`.  
**Applied fix:** use `defaultValue` for the static/current report date inputs as appropriate.  
**Current action:** keep the fix unless the component is refactored into fully controlled state with a valid `onChange` callback.

### 20.4 Work Activity subtasks displayed generically

**Observed/requested:** report showed a generic subtask auto-completion statement and did not display the actual subtask title adequately.  
**Applied refinement:** render the real subtask title and place subtasks under the matching parent workflow step in the UI and PDF.  
**Validation:** user reported lint and build succeeded after the patch.  
**Current action:** inspect PDF rendering with long subtask labels and multi-page records.

### 20.5 MySQL safe update mode blocked cleanup

**Observed:** MySQL error 1175 on a DELETE statement.  
**Suggested workaround:** set `SQL_SAFE_UPDATES` off for the cleanup session, rerun the complete reviewed script, then restore it.  
**Validation:** cleanup completion has not been confirmed in the available record.

### 20.6 TypeScript, lint and pagination work

The user reported that several lint and TypeScript errors were resolved during the November page/report work. The exact full issue list and commits are not available in this handover. Run the current lint and build rather than relying on older results.

---

## 21. Source Paths and Files to Inspect First

These paths are known from the project structure, package snapshot and later work. Confirm actual existence and current contents in the live project before editing.

### 21.1 Project root/configuration

```text
package.json
next.config.ts
prisma/schema.prisma
prisma.config.ts             # verify whether present
.env                         # local secret file; never share/commit
scripts/prepare-desktop.cjs
electron/main.cjs
electron/ai-global-logo.ico
```

### 21.2 UI route folders

```text
app/login/
app/dashboard/
app/clients/
app/files/
app/workflows/
app/staff/
app/staff-work/
app/reports/work-activity/
app/payments/
app/calendar/
app/third-parties/
app/settings/
app/settings/document-types/
app/audit-logs/
```

### 21.3 API folders

```text
app/api/auth/
app/api/clients/
app/api/files/
app/api/workflows/
app/api/staff/
app/api/third-parties/
app/api/document-types/
app/api/expenses/
app/api/calendar/
app/api/reports/
app/api/settings/
```

### 21.4 Work Activity files

```text
app/reports/work-activity/page.tsx
app/api/reports/work-activity/route.ts
```

Other related files may include shared navigation, report filter components, PDF logo assets under `public/` and the Prisma migration creating `workflow_activity_logs`. Search the working tree before assuming exact shared-component filenames.

---

## 22. Git and Release Handling

### 22.1 Repository information

- Local project: `client-workflow-system`.
- Branch noted in current project context: `main`.
- Remote is referred to as `origin` in prior Git instructions.
- The exact GitHub repository URL was not present in the verified project notes used for this document.
- Do not invent the remote URL or assume all latest local changes have been pushed.

### 22.2 Inspect before commit

From PowerShell in the project root:

```powershell
git status --short
git branch --show-current
git remote -v
git diff --check
git diff --stat
```

Review the actual diff before staging. Be careful not to commit `.env`, generated installer output, database dumps, local backups or customer data unless intentionally required.

### 22.3 Safe release sequence

```powershell
npm run lint
npx prisma generate
npm run build
npm run desktop:dist
```

Then test the EXE/installer. Commit and push should be separate intentional actions after reviewing the diff and customer approval. Do not run `git reset --hard`, force-push, overwrite the user's work or automatically stage every file without checking status.

### 22.4 Current release status

The user discussed GitHub release and desktop installer generation. The most recent confirmed project context did not establish a commit hash or prove that the final Work Activity refinements were pushed after the build. Verify `git status`, recent commit history and `origin` before saying the current version is on GitHub.

---

## 23. Current Development Status

| Current checkpoint | Status on 6 December 2026 |
|---|---|
| Hosted web release | Live; HTTPS login, owner sign-in and sidebar branding confirmed. |
| Source baseline | App release 46eab96 and Docker release 6438587 on the feature branch. |
| Database design | Separate Workflow and Gym MySQL servers; one private phpMyAdmin interface. |
| Customer handover | Started; customer office-browser check, staff acceptance and restore confirmation remain open. |
| Windows installer | Historical; not a dependency of this web release. |

### Historical November status (superseded where noted above)

### 23.1 Implemented or reported present

| Area | Recorded status | Evidence / qualification |
|---|---|---|
| Next.js/React application | Present | Project build output and page/API route history |
| Prisma + MySQL data layer | Present | Prisma schema snapshots and migrations |
| Login/logout | Present | `/api/auth/login`, `/api/auth/logout`; session cookie used by report API |
| Clients and client files | Present | Pages, models and API routes in build output |
| Workflow templates, steps, subtasks | Present | Prisma models and workflow API routes |
| Standard/document-based workflow tracking | Present in 19 Nov schema snapshot | `WorkflowTrackingMode` and file document model |
| Document types/languages/pricing | Present | Models, pages and API route records |
| Staff assignment | Present | Staff master and execution-assignee fields/routes |
| File charges/payments/installments/refunds | Schema foundation present | 19 Nov schema; later partial-refund code reported, exact current implementation needs source reconciliation |
| Finance/Payments dashboard | Present | Captured page and later pagination/filter updates reported |
| Expenses | Present | Prisma model and API route records |
| Calendar | Present | Prisma model and API route records |
| Audit Logs | Present | Prisma model/page and later pagination update reported |
| Work Activity activity-log model | Present in 19 Nov schema snapshot | `WorkflowActivityLog` and intended migration |
| Work Activity report UI/PDF | Installed and validated at build level | User reported routes loaded and lint/build succeeded after hierarchy/title patches |
| Electron Windows packaging | Present | Package configuration and previous build/install attempts |

### 23.2 Latest explicit Work Activity check

- `GET /staff-work 200` was observed.
- `GET /reports/work-activity 200` was observed.
- The user confirmed lint and build succeeded after the Work Activity subtask-title/hierarchy patch.
- Full final-EXE acceptance after all changes still needs to be performed.

### 23.3 Payment and finance qualifications

- Recent changes include partial-refund work and separation of payment status from workflow status.
- Exact final refund formulas, migration version and UI behavior were not fully contained in the November 19 schema snapshot.
- Inspect the latest local source and database migration status before changing financial logic.

### 23.4 Database cleanup qualification

- Operational-data cleanup was requested.
- The first attempt hit MySQL safe update error 1175.
- The user was given the session-level safe-update workaround.
- Successful completion is not confirmed in the current record.

### 23.5 Customer modifications

The customer has now indicated that additional modifications are requested. The actual change requests have **not yet been supplied in this handover context**. Do not invent or start implementation based on assumptions. Record every received change in Section 25, then update the affected business rules, schema, screens, APIs, reports, migration plan and tests.

---

## 24. Highest-Priority Verification Before the Next Customer Change

Before changing the system, establish the current truth from the working copy:

1. Confirm project path, current branch, `git status --short` and latest commit.
2. Inspect current `package.json`, `prisma/schema.prisma`, `prisma.config.ts`, `.env` variable names (not values), and Prisma migration folders.
3. Reconcile the active schema with the 19 November snapshot in Section 6, especially PaymentStatus, refunds, cancellation and WorkflowActivityLog.
4. Inspect the current finance/payment API routes and verify the partial-refund calculations and transaction rules.
5. Inspect the active Work Activity page/API and confirm it queries `workflow_activity_logs` with the intended Colombo date boundaries.
6. Confirm the cleanup SQL result by checking row counts and the `file_number_sequences` record; do not rerun destructive SQL without backup and database confirmation.
7. Run current lint/build before customer modifications to establish a baseline.
8. Verify the final Electron runtime packaging path and run the desktop installer smoke test after the next release build.

### Recommended PowerShell baseline commands

```powershell
Set-Location '<local-workspace>\client-workflow-system'

Write-Host '--- PROJECT ---'
Get-Location

Write-Host '--- GIT BRANCH / STATUS ---'
git branch --show-current
git status --short

git log -5 --oneline

Write-Host '--- NODE / NPM ---'
node -v
npm -v

Write-Host '--- PACKAGE SCRIPTS / VERSIONS ---'
Get-Content .\package.json

Write-Host '--- PRISMA MIGRATIONS ---'
Get-ChildItem .\prisma\migrations -Directory | Select-Object Name

Write-Host '--- BASELINE VALIDATION ---'
npm run lint
npx prisma generate
npm run build
```

Do not paste `.env` contents into chat. If a file needs review, upload that exact current file or provide a targeted PowerShell output that excludes secrets.

---

## 25. Customer Change Request Register

This register is the permanent log for all new customer requests. Add a new numbered entry for each change. Do not overwrite old decisions; mark them superseded and link to the new request.

### CR-000 — Initial register state

- **Date recorded:** 22 November 2026.
- **Request source:** Customer has advised that modifications are coming.
- **Actual change description:** Not yet supplied.
- **Affected modules:** Pending.
- **Business rules affected:** Pending.
- **Database/schema impact:** Pending.
- **API impact:** Pending.
- **UI/report impact:** Pending.
- **Migration/backfill impact:** Pending.
- **Acceptance criteria:** Pending.
- **Implementation status:** Not started; awaiting the customer's specific requirements.

### December release entries

| ID | Scope | Status / acceptance |
|---|---|---|
| CR-001 | Enquiry intake, callback queues, quoting, owner assignment, safe deletion and client transfer | Released. Verify staff can repeat new/existing-client and callback flows. |
| CR-002 | Service-specific file creation, lifecycle, payment-gated start, delivery and final closure | Released. Repeat the delivered-with-outstanding acceptance case before sign-off. |
| CR-003 | Per-file expenses, finance dashboard, Company Profile, receipts, payment summaries and PDF/WhatsApp handoff | Released. Live sidebar branding confirmed; repeat receipt/finance checks using test data. |
| CR-004 | Staff roles, page/action enforcement, mobile UI, delivery queues and grouped Customer Journey | Released. Test named customer staff accounts against their permissions. |
| CR-005 | Private-first web deployment, persistent uploads, HTTPS launch and private database administration | Released. Customer office sign-in and backup/restore arrangements remain to be confirmed. |

### New change entry template

```markdown
### CR-XXX — [Short change title]

- **Date requested:** YYYY-MM-DD
- **Requested by:** Customer / named role (do not invent a person's name)
- **Original wording:**
- **Business problem / reason:**
- **Current behavior:**
- **Required behavior:**
- **Affected modules/pages:**
- **Affected API routes/services:**
- **Affected database models/tables/columns:**
- **Migration/backfill/data-retention plan:**
- **Permissions/security impact:**
- **Financial/reporting impact:**
- **Edge cases:**
- **Acceptance criteria:**
- **Implementation files changed:**
- **Backup/migration name:**
- **Validation performed:**
- **Runtime/customer test result:**
- **Git commit / release version:**
- **Status:** Proposed / Clarified / Approved / In Progress / Implemented / Tested / Released / Superseded
```

---

## 26. Development Protocol for Future Work

1. **Read this master first.** Use it to understand the business rules and history, but do not treat a historical snapshot as newer than the live source.
2. **Inspect current files before patching.** Request or read the exact current file when the source is not available in the conversation. Do not replace newer work with an older Library snapshot or stale generated patch.
3. **Clarify only real business ambiguity.** Preserve all existing agreed rules; ask one focused question only where the missing answer would change data design, money handling, permissions or user-visible behavior.
4. **Plan the change across layers.** Identify database, Prisma migration, API, UI, report/PDF, audit, validation, desktop packaging and data migration impacts.
5. **Back up first.** For schema changes, record the migration and understand rollback/data compatibility. For code patches, create timestamped backups where appropriate.
6. **Keep history.** Do not erase audit, payment, refund or workflow activity history as a shortcut to changing current status.
7. **Preserve existing data.** Price snapshots, file numbers, payment allocations, refunds, historic activity and document/language snapshots must be considered.
8. **Validate.** Run formatting/lint, Prisma validation/generation, production build, targeted API/database tests and UI acceptance steps.
9. **Test Electron separately.** A browser build passing does not prove a packaged Windows installer works.
10. **Record exact evidence.** Include commands, outputs, file paths, migration names, known limitations, user/customer test result and release commit in the next dated checkpoint.
11. **Do not push without intent.** Inspect Git changes and ask/act according to the user's explicit release instruction. Never overwrite the user's uncommitted work.
12. **Update this master after each milestone.** Add a dated checkpoint and update the current status table; keep historical checkpoints rather than deleting them.

---

## 27. Exact Instructions for Continuing in a New ChatGPT Conversation

Start the next technical conversation by uploading this master file and saying:

> “This is the authoritative handover for the A&I Global Client Workflow System. Read it fully before suggesting changes. The customer has new modifications; I will provide them next. Preserve all current business rules and verify the live source before editing. Update the master file after completing each approved change.”

Then provide the customer's exact change request. If implementation depends on the current local code, upload the relevant current files or provide the PowerShell output requested by the assistant. Do not make the assistant rely on an older schema or installer snapshot when a newer local version exists.

---

## 28. Chronological Project Checkpoints

This section is append-only. Later checkpoints supersede earlier status statements, but the earlier records remain useful for understanding why the system is structured as it is.

### 28.1 September 2026 — Application and initial desktop packaging

- A Next.js 16.3.5 application with Prisma/MySQL and Electron packaging was being built.
- The captured `desktop:dist` build compiled Next.js and generated a Windows NSIS installer.
- The first captured installed/unpacked executable failed to start its Next server because it could not find module `next` in the packaged runtime.
- Later `package-final.json` included a `desktop-runtime` resource, a preparation script and application metadata; this represents a later packaging direction.
- The September build output listed the main UI pages and API routes in Sections 4 and 15.

### 28.2 September–October 2026 — Finance and reporting foundations

- The Prisma model family included clients, files, workflow templates/steps/subtasks, payments, installments, payment allocations, refunds, expenses, calendar events and audit logs.
- Finance dashboard work used date filters, summary cards, LKR formatting and a monthly cleared-payment chart in a captured page snapshot.
- Work Activity report scripts were prepared/installed around 29 October, with a Prisma migration named `add_workflow_activity_logs`.
- The Work Activity feature was built around `WorkflowActivityLog` so activity could be reported by date and staff with snapshot names.

### 28.3 19 November 2026 — Prisma schema snapshot

- A full 819-line Prisma schema snapshot was shared.
- It included standard/document-based workflow tracking, workflow document records, language-aware document pricing, file cancellation settlement fields, refunds/installments/payment allocation, generic audit logs and `WorkflowActivityLog`.
- This is the schema baseline documented in Section 6, not a guarantee of the final schema after later changes.

### 28.4 20–22 November 2026 — Recent workflow system continuation

- Recent work included payment/refund behavior, including partial-refund changes.
- Workflow status was explicitly separated from payment status.
- Files page pagination and date fields were refined.
- Audit Logs pagination was refined.
- Finance/Payments page pagination was refined.
- Work Activity report refinements included company logo positioning, subtasks nested beneath the correct parent workflow step, display of actual subtask titles and removal of misleading generic completion text.
- A controlled date-input warning was addressed by using default-value behavior for the relevant report inputs.
- The user reported the relevant Work Activity routes returned HTTP 200 and confirmed lint/build succeeded after the subtask-detail patch.
- GitHub push/commit status for every final patch is not confirmed in the handover context.
- A request was made to clear operational test data while preserving master data. MySQL error 1175 safe-update mode blocked the first deletion attempt; final cleanup success is not confirmed.
- The customer has now said additional modifications are needed; the exact requirements remain to be recorded in Section 25.

---

### 28.5 December 2026 - Web release and deployment

- 3-5 December: added staff roles, enquiry follow-up and client transfer, customer journey, delivery and closure controls, contact improvements, deletion history and file expenses.
- 6 December: added Company Profile, payment receipts, receipt PDFs, selected payment summaries and WhatsApp download-and-open. Published the app and Docker deployment on the feature branch.
- 6 December: migrated the hosted Workflow schema, verified private sign-in, added the HTTPS route, and confirmed public owner sign-in and sidebar branding. Kept Gym and Workflow MySQL separate and verified private phpMyAdmin can reach both.
- 6 December: the operator began handover. Public HTTPS and logged-out redirect checks passed. Customer office-network sign-in, staff-role acceptance and restoration remain separate checks.

---

## 29. Open Questions and Unknowns — Do Not Guess

The questions below came from the November baseline. Use the December release section first for current status and open acceptance checks.

The following must be confirmed from the customer or active source when relevant:

1. What exact customer modifications are being requested next?
2. What is the current active database name, MySQL host and runtime configuration? Do not disclose credentials.
3. What is the current exact `package.json` version and final installer artifact name?
4. Is the November 19 Prisma snapshot still current, or have additional payment/refund migrations been applied?
5. What precise formula is used for partial refunds and net collections?
6. Does current refund status include a new partial-refund enum value or use a calculated state?
7. What is the exact current file-cancellation refund/credit transaction implementation?
8. Are all file/task/subtask status mutations recorded to both task history/activity log and generic audit as required?
9. Is there a current restore/reopen route for cancelled files?
10. Which access-control roles/permissions, if any, are now implemented beyond the `User`/`Staff` schema snapshot?
11. Did the requested operational-data cleanup complete successfully?
12. What commit contains the latest Work Activity, payment and pagination updates?
13. Has a final Windows installer built from those latest changes been installed and tested end-to-end?
14. What is the official GitHub repository URL for this client workflow project?
15. Is the customer deployment using a local MySQL service, a LAN database server or a hosted MySQL server?

---

## 30. Master Document Maintenance Rules

- The **Last updated** date at the top must be changed whenever this file changes materially.
- Every new customer request gets a `CR-XXX` entry in Section 25.
- Every completed milestone gets a dated entry in Section 28.
- The current status table in Section 23 must reflect the newest evidence.
- Historical information must not be silently deleted; mark old statements superseded and add a newer checkpoint.
- Facts from the source must be labelled as source-confirmed, user-reported, planned, or unverified where those distinctions matter.
- Do not store passwords, API keys, database URLs containing credentials, private customer identity documents or production customer records in this file.
- When a code path, schema or API changes, update both the relevant technical section and the chronological checkpoint.
- At the end of each significant change, record: files changed, migration, business rule, tests run, test result, remaining risk and Git/release status.

---

**End of master record.** The next release gate is the customer acceptance walkthrough and backup/restore confirmation.