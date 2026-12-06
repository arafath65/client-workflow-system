import { authorizeBusinessApi } from "@/lib/business-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  const accessDenied = await authorizeBusinessApi("/api/files/next-number", "GET");
  if (accessDenied) return accessDenied;
  try {
    // --------------------------------------------------
    // Check existing sequence
    // --------------------------------------------------

    const sequence =
      await prisma.fileNumberSequence.findUnique({
        where: {
          id: 1,
        },
      });

    let nextNumber = 1;

    if (sequence) {
      nextNumber = sequence.nextNumber;
    } else {
      // ------------------------------------------------
      // Sequence does not exist yet.
      // Find the highest existing AIG number.
      // ------------------------------------------------

      const lastFile =
        await prisma.clientFile.findFirst({
          where: {
            fileNumberType: "SYSTEM",
            fileNumber: {
              startsWith: "AIG-",
            },
          },
          orderBy: {
            fileNumber: "desc",
          },
          select: {
            fileNumber: true,
          },
        });

      if (lastFile?.fileNumber) {
        const numberPart =
          lastFile.fileNumber.replace(
            "AIG-",
            ""
          );

        const parsed =
          Number(numberPart);

        if (
          Number.isInteger(parsed) &&
          parsed >= 1
        ) {
          nextNumber = parsed + 1;
        }
      }
    }

    const fileNumber = `AIG-${String(
      nextNumber
    ).padStart(6, "0")}`;

    // --------------------------------------------------
    // Audit Log: Preview next file number
    // --------------------------------------------------

    await writeAuditLog({
      module: "FILES",
      action: "PREVIEW_NEXT_NUMBER",
      entity: "CLIENT_FILE",
      description: `Previewed next file number: ${fileNumber}`,
      metadata: {
        fileNumber,
        nextNumber,
      },
    });

    return NextResponse.json({
      success: true,
      fileNumber,
    });
  } catch (error) {
    console.error(
      "Preview next file number error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to preview File Number.",
      },
      { status: 500 }
    );
  }
}