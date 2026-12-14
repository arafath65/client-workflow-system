import { createHash, timingSafeEqual } from "node:crypto";
import { enquiryFields } from "@/lib/follow-ups";

const maxBytes = 8192;
const fingerprint = (value: string) => createHash("sha256").update(value).digest();
class IntakeError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
function reply(status: number, code?: string) {
  return Response.json(code ? { success: false, code } : { success: true }, {
    status, headers: { "Cache-Control": "no-store" },
  });
}

async function readJson(request: Request) {
  const media = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (media !== "application/json") throw new IntakeError(415, "JSON_REQUIRED");
  const size = request.headers.get("content-length");
  if (size && (!/^\d+$/.test(size) || Number(size) > maxBytes)) {
    throw new IntakeError(413, "PAYLOAD_TOO_LARGE");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new IntakeError(400, "INVALID_ENQUIRY");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new IntakeError(413, "PAYLOAD_TOO_LARGE");
      }
      chunks.push(next.value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, bytes))) as unknown;
  } finally {
    reader.releaseLock();
  }
}

function payload(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new IntakeError(400, "INVALID_ENQUIRY");
  const data = input as Record<string, unknown>;
  const id = data.enquiry_id;
  if (typeof id !== "string" || !/^[\x21-\x7e]{1,512}$/.test(id) || data.channel !== "whatsapp") {
    throw new IntakeError(400, "INVALID_ENQUIRY");
  }
  const conversation = data.conversation_id;
  if (conversation != null && (typeof conversation !== "string" || !/^[\x21-\x7e]{1,128}$/.test(conversation))) {
    throw new IntakeError(400, "INVALID_ENQUIRY");
  }
  const name = data.customer_name;
  if (name != null && typeof name !== "string") throw new IntakeError(400, "INVALID_ENQUIRY");
  // ChatBiz supplies an international WhatsApp number; require a country code rather than guessing.
  if (typeof data.whatsapp_number !== "string" || !/^\+?[1-9]\d{6,14}$/.test(data.whatsapp_number.trim())) {
    throw new IntakeError(400, "INVALID_ENQUIRY");
  }
  const values = enquiryFields({
    name: typeof name === "string" && name.trim() ? name : "WhatsApp enquiry",
    phone: data.whatsapp_number,
    service: data.service,
    source: "WHATSAPP_MESSAGE",
  });
  return { eventKey: fingerprint(id).toString("hex"), conversationId: conversation ?? null, values };
}

export type ChatBizEnquiry = ReturnType<typeof payload>;

export function createChatBizWebhook(options: {
  secret: () => string | undefined;
  save: (enquiry: ChatBizEnquiry) => Promise<void>;
  onFailure?: () => void;
}) {
  return async (request: Request) => {
    const secret = options.secret();
    if (!secret || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) return reply(503, "WEBHOOK_NOT_CONFIGURED");
    const supplied = request.headers.get("x-chatbiz-secret");
    if (!supplied || supplied.length > 128 || !timingSafeEqual(fingerprint(secret), fingerprint(supplied))) {
      return reply(401, "UNAUTHORIZED");
    }
    let enquiry: ChatBizEnquiry;
    try {
      enquiry = payload(await readJson(request));
    } catch (error) {
      return error instanceof IntakeError ? reply(error.status, error.code) : reply(400, "INVALID_ENQUIRY");
    }
    try {
      await options.save(enquiry);
      return reply(200);
    } catch {
      // Failed responses are retryable. Do not leak request bodies, tokens, or SQL errors.
      options.onFailure?.();
      return reply(503, "ENQUIRY_NOT_SAVED");
    }
  };
}
