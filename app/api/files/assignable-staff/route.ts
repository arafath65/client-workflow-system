import { NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/business-access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const denied = await authorizeBusinessApi("/api/files/assignable-staff", "GET");
  if (denied) return denied;
  try {
    const staff = await prisma.staff.findMany({ where: { status: true }, orderBy: { name: "asc" },
      select: { id: true, name: true, status: true } });
    return NextResponse.json({ staff }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Unable to load staff options." }, { status: 500 });
  }
}
