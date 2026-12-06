import { NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/business-access";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const denied = await authorizeBusinessApi("/api/follow-ups/client-options", "GET");
  if (denied) return denied;
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120) ?? "";
  if (!query) return NextResponse.json({ clients: [] }, { headers: { "Cache-Control": "no-store" } });
  const digits = query.replace(/\D/g, "");
  const local = digits.startsWith("0") && digits.length === 10 ? digits.slice(1) : digits;
  const clients = await prisma.client.findMany({ where: { status: true, OR: [
    { name: { contains: query } }, { phone: { contains: query } }, { whatsapp: { contains: query } }, ...(local.length >= 3 ? [{ phone: { contains: local } }, { whatsapp: { contains: local } }] : []),
  ] }, orderBy: [{ name: "asc" }, { id: "asc" }], take: 25, select: { id: true, name: true, phone: true, whatsapp: true, email: true } });
  return NextResponse.json({ clients }, { headers: { "Cache-Control": "no-store" } });
}
