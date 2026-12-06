import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { sources } from "@/lib/follow-up-labels";

export const FOLLOW_UP = "FOLLOW_UPS";
export const FOLLOW_UP_INVOICES = "FOLLOW_UP_INVOICES";

export class FollowUpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function failFollowUp(error: unknown) {
  if (error instanceof FollowUpError) return NextResponse.json({ success: false, message: error.message }, { status: error.status });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return NextResponse.json({ success: false, message: "Another update was saved first. Refresh and try again." }, { status: 409 });
  }
  if (error instanceof SyntaxError) return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  console.error("Follow-up action failed", error instanceof Error ? error.name : "Unknown");
  return NextResponse.json({ success: false, message: "Unable to save the enquiry. Please try again." }, { status: 500 });
}

export function validId(value: unknown): number {
  if (typeof value !== "number" && (typeof value !== "string" || !/^[1-9]\d*$/.test(value))) throw new FollowUpError("Invalid reference.");
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) throw new FollowUpError("Invalid reference.");
  return id;
}

export function field(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new FollowUpError(label + " is required and must be at most " + max + " characters.");
  return value.trim();
}

export function normalizedPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0094") && digits.length === 13) return "+" + digits.slice(2);
  if (digits.startsWith("94") && digits.length === 11) return "+" + digits;
  if (!raw.startsWith("+") && digits.startsWith("0") && digits.length === 10) return "+94" + digits.slice(1);
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  return "+" + digits;
}

export function enquiryEmail(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new FollowUpError("Enter a valid email address.");
  const email = value.trim();
  if (!email) return null;
  if (email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FollowUpError("Enter a valid email address.");
  return email;
}

function contactNumber(value: unknown, label: string) {
  const rawPhone = field(value, label, 32);
  const phone = normalizedPhone(rawPhone);
  if (!/^\+?[0-9() .-]+$/.test(rawPhone) || !/^\+[1-9]\d{6,14}$/.test(phone)) {
    throw new FollowUpError("Enter a valid " + label.toLowerCase() + ", including the country code for numbers outside Sri Lanka.");
  }
  return phone;
}

export function enquiryFields(body: Record<string, unknown>) {
  const phone = contactNumber(body.phone, "Phone number");
  const whatsapp = body.whatsapp === undefined ? phone : body.whatsapp === null || (typeof body.whatsapp === "string" && !body.whatsapp.trim()) ? null : contactNumber(body.whatsapp, "WhatsApp number");
  if (typeof body.source !== "string" || !Object.hasOwn(sources, body.source)) throw new FollowUpError("Select an enquiry source.");
  return { name: field(body.name, "Customer name", 160), service: field(body.service, "Requested service", 160),
    phone, whatsapp, email: enquiryEmail(body.email), source: body.source as keyof typeof sources };
}

export async function enquiryService(tx: Prisma.TransactionClient, body: Record<string, unknown>, previousId: number | null = null) {
  const raw = body.workflowTemplateId;
  if (raw === undefined) return { workflowTemplateId: previousId, service: body.service };
  if (raw === "" || raw === null) return { workflowTemplateId: null, service: body.service };
  const id = validId(raw);
  const template = await tx.workflowTemplate.findUnique({ where: { id }, select: { name: true, status: true } });
  if (!template || (!template.status && id !== previousId)) throw new FollowUpError("Choose an active service type.");
  const service = typeof body.service === "string" && body.service.trim() ? body.service : template.name;
  return { workflowTemplateId: id, service };
}

export function callbackDate(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^(20\d{2})-\d{2}-\d{2}$/.test(value)) throw new FollowUpError("Choose a valid callback date.");
  const date = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new FollowUpError("Choose a valid callback date.");
  return date;
}

export function writeFollowUpAudit(tx: Prisma.TransactionClient, userId: number, id: number, action: string, description: string, details?: Record<string, unknown>) {
  return tx.auditLog.create({ data: { userId, module: action === "INVOICE_SENT" ? FOLLOW_UP_INVOICES : FOLLOW_UP, entity: "FOLLOW_UP", entityId: id, action, description,
    metadata: details ? JSON.stringify(details) : null } });
}

export async function matchingClients(tx: Prisma.TransactionClient, phone: string, whatsapp: string | null = null) {
  const numbers = new Set([phone, ...(whatsapp ? [whatsapp] : [])]);
  const tails = Prisma.join([...new Set([...numbers].map((number) => number.slice(-7)))]);
  // Account for existing numbers saved with spaces, +94 or the local leading zero.
  const candidates = await tx.$queryRaw<Array<{ id: number; name: string; phone: string | null; whatsapp: string | null; status: boolean | number | bigint }>>(
    Prisma.sql`SELECT id, name, phone, whatsapp, status FROM clients WHERE RIGHT(REGEXP_REPLACE(whatsapp, '[^0-9]', ''), 7) IN (${tails}) OR RIGHT(REGEXP_REPLACE(phone, '[^0-9]', ''), 7) IN (${tails}) ORDER BY status DESC, name, id`
  );
  return candidates.filter((row) => [row.phone, row.whatsapp].some((value) => value && numbers.has(normalizedPhone(value.trim()))))
    .map((row) => ({ id: row.id, name: row.name, active: Boolean(row.status) }));
}

export async function convertClient(tx: Prisma.TransactionClient, enquiryId: number, selectedClientId: number | null, allowCreate: boolean, actorId: number) {
  const enquiry = await tx.followUp.findUnique({ where: { id: enquiryId } });
  if (!enquiry) throw new FollowUpError("Enquiry not found.", 404);
  if (enquiry.status !== "ACCEPTED" || enquiry.fileId) throw new FollowUpError("Only an accepted enquiry can be converted once.", 409);
  if (enquiry.clientId) {
    if (selectedClientId !== null && selectedClientId !== enquiry.clientId) throw new FollowUpError("Use the customer already linked to this enquiry.", 409);
    const linked = await tx.client.findFirst({ where: { id: enquiry.clientId, status: true }, select: { id: true, name: true } });
    if (!linked) throw new FollowUpError("Reactivate the linked customer before creating a job.", 409);
    return linked;
  }
  const matches = await matchingClients(tx, enquiry.phone, enquiry.whatsapp);
  if (selectedClientId !== null) {
    const selected = matches.find((client) => client.id === selectedClientId && client.active);
    if (!selected) throw new FollowUpError("Select an active client with a matching contact number.", 409);
    return selected;
  }
  if (matches.length) throw new FollowUpError("A client already has one of these contact numbers. Select the existing client, or ask an administrator to reactivate it.", 409);
  if (!allowCreate) throw new FollowUpError("You do not have permission to create a client.", 403);
  const newClient = await tx.client.create({ data: { name: enquiry.name, phone: enquiry.phone, whatsapp: enquiry.whatsapp, email: enquiry.email }, select: { id: true, name: true } });
  await tx.auditLog.create({ data: { userId: actorId, module: "CLIENTS", entity: "CLIENT", entityId: newClient.id, action: "CREATE",
    description: "Client created from a customer enquiry.", metadata: JSON.stringify({ followUpId: enquiryId }) } });
  return newClient;
}
