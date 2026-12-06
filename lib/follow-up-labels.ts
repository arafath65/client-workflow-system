export const sources = {
  PHONE: "Phone call",
  WHATSAPP_CALL: "WhatsApp call",
  WHATSAPP_MESSAGE: "WhatsApp message",
  WALK_IN: "Walk-in",
  EMAIL: "Email",
  OTHER: "Other",
} as const;

export const statuses = {
  NEW: "New",
  CONTACTED: "In follow-up",
  ACCEPTED: "Accepted",
  CLOSED: "Closed",
  CONVERTED: "Job file created",
  QUOTE_SENT: "Quotation sent",
  WAITING_REPLY: "Waiting for customer",
  REJECTED: "Declined",
} as const;

export const openStatuses = ["NEW", "CONTACTED", "QUOTE_SENT", "WAITING_REPLY", "ACCEPTED"] as const;
export const editableStatuses = ["NEW", "CONTACTED", "WAITING_REPLY", "ACCEPTED", "REJECTED", "CLOSED"] as const;
export const dispatchMethods = ["WhatsApp", "Email", "In person", "Other"] as const;

export function officeDay() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
}

export function formatCallback(value: string | null) {
  return value ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value)) : "Not scheduled";
}

export const protectedEnquiryActions = ["CONTACT", "QUOTE_SENT", "STATUS_CHANGE"] as const;
