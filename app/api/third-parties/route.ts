import { authorizeBusinessApi } from "@/lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

// ==================================================
// GET - Load Third Parties
// ==================================================

export async function GET() {
  const accessDenied = await authorizeBusinessApi("/api/third-parties", "GET");
  if (accessDenied) return accessDenied;
  try {
    const thirdParties = await prisma.thirdParty.findMany({
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      thirdParties,
    });
  } catch (error) {
    console.error("Get third parties error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load third parties.",
      },
      {
        status: 500,
      }
    );
  }
}

// ==================================================
// POST - Create Third Party
// ==================================================

export async function POST(request: NextRequest) {
  const accessDenied = await authorizeBusinessApi("/api/third-parties", "POST");
  if (accessDenied) return accessDenied;
  try {
    const body = await request.json();

    const name =
      typeof body.name === "string"
        ? body.name.trim()
        : "";

    const whatsapp =
      typeof body.whatsapp === "string"
        ? body.whatsapp.trim()
        : "";

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message: "Third party name is required.",
        },
        {
          status: 400,
        }
      );
    }

    const existing = await prisma.thirdParty.findFirst({
      where: {
        name: {
          equals: name,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A third party with this name already exists.",
        },
        {
          status: 409,
        }
      );
    }

    const thirdParty = await prisma.thirdParty.create({
      data: {
        name,
        whatsapp: whatsapp || null,
        status: true,
      },
    });

    // Audit log: third party created
    await writeAuditLog({
      module: "THIRD_PARTY",
      action: "CREATE",
      entity: "THIRD_PARTY",
      entityId: thirdParty.id,
      description: `Created third party: ${thirdParty.name}`,
      metadata: {
        thirdPartyId: thirdParty.id,
        name: thirdParty.name,
        whatsapp: thirdParty.whatsapp,
        status: thirdParty.status,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Third party created successfully.",
        thirdParty,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("Create third party error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create third party.",
      },
      {
        status: 500,
      }
    );
  }
}