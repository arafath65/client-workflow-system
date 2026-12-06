export const deliveryMethods = {
  COLLECTION: "Collected in person", COURIER: "Courier", EMAIL: "Email", WHATSAPP: "WhatsApp", OTHER: "Other"
} as const;

export function deliveryStatus(status: string, ready: boolean, delivered: boolean) {
  if (delivered) return "Delivered";
  if (status === "CANCELLED") return "Cancelled";
  if (status !== "COMPLETED") return "Work not completed";
  return ready ? "Ready for Delivery" : "Awaiting delivery preparation";
}
