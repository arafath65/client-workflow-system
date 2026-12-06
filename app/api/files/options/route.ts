import { NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/business-access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const denied = await authorizeBusinessApi("/api/files/options", "GET");
  if (denied) return denied;
  try {
    const [workflows, documentTypes, thirdParties] = await Promise.all([
      prisma.workflowTemplate.findMany({ where: { status: true }, orderBy: { name: "asc" },
        select: { id: true, name: true, baseAmount: true, trackingMode: true } }),
      prisma.documentType.findMany({ where: { status: true }, orderBy: { name: "asc" }, select: {
        id: true, name: true, description: true, defaultAmount: true,
        languages: { where: { language: { status: true } }, select: {
          languageId: true, price: true, language: { select: { id: true, name: true, status: true } },
        }, orderBy: { language: { name: "asc" } } },
      } }),
      prisma.thirdParty.findMany({ where: { status: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    ]);
    return NextResponse.json({ workflows, documentTypes, thirdParties }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Unable to load file options." }, { status: 500 });
  }
}
