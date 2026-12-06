import { authorizeBusinessApi } from "@/lib/business-access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const accessDenied = await authorizeBusinessApi("/api/test-db", "GET");
  if (accessDenied) return accessDenied;
  try {
    const userCount = await prisma.user.count();
    const staffCount = await prisma.staff.count();
    const clientCount = await prisma.client.count();

    return Response.json({
      success: true,
      message: "Database connection successful",
      counts: {
        users: userCount,
        staff: staffCount,
        clients: clientCount,
      },
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return Response.json(
      {
        success: false,
        message: "Database connection failed",
      },
      { status: 500 }
    );
  }
}