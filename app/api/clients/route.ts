import { authorizeBusinessApi } from "@/lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET(
  request: NextRequest
) {
  const accessDenied = await authorizeBusinessApi("/api/clients", "GET");
  if (accessDenied) return accessDenied;
  try {
    const {
      searchParams,
    } = new URL(request.url);

    const search =
      searchParams
        .get("search")
        ?.trim() || "";

    const status =
      searchParams
        .get("status") || "";

    const where = {
      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                },
              },
              {
                whatsapp: {
                  contains: search,
                },
              },
            ],
          }
        : {}),

      ...(status === "ACTIVE"
        ? {
            status: true,
          }
        : status === "INACTIVE"
          ? {
              status: false,
            }
          : {}),
    };

    const clients =
      await prisma.client.findMany({
        where,

        orderBy: {
          name: "asc",
        },
      });

    return NextResponse.json({
      success: true,
      clients,
    });
  } catch (error) {
    console.error(
      "Get clients error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to load clients.",
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
) {
  const accessDenied = await authorizeBusinessApi("/api/clients", "POST");
  if (accessDenied) return accessDenied;
  try {
    const body =
      await request.json();

    const name = String(
      body.name || ""
    ).trim();

    const whatsapp = String(
      body.whatsapp || ""
    ).trim();

    if (!name) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Client name is required.",
        },
        { status: 400 }
      );
    }

    // --------------------------------------------------
    // Duplicate WhatsApp Check
    // --------------------------------------------------

    if (whatsapp) {
      const existingClient =
        await prisma.client.findFirst({
          where: {
            whatsapp,
          },

          select: {
            id: true,
            name: true,
            whatsapp: true,
            status: true,
          },
        });

      if (existingClient) {
        return NextResponse.json(
          {
            success: false,
            duplicate: true,
            client:
              existingClient,
            message:
              "A client with this WhatsApp number already exists.",
          },
          { status: 409 }
        );
      }
    }

    // --------------------------------------------------
    // Create Client
    // --------------------------------------------------

    const client =
      await prisma.client.create({
        data: {
          name,
          whatsapp:
            whatsapp || null,
          status: true,
        },
      });

    await writeAuditLog({
      module: "CLIENTS",

      action: "CREATE",

      entity: "Client",

      entityId: client.id,

      description: `Created client: ${client.name}`,

      metadata: {
        name: client.name,
        whatsapp: client.whatsapp,
        status: client.status,
      },
    });

    return NextResponse.json(
      {
        success: true,
        client,
        message:
          "Client created successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Create client error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to create client.",
      },
      { status: 500 }
    );
  }
}