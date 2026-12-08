import { authorizeBusinessApi } from "@/lib/business-access";
import { readSessionCookie } from "@/lib/request-session";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { parseStaffLogin, staffPasswordMinimum } from "@/lib/staff-login-policy";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE } from "@/lib/session-token";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const accessDenied = await authorizeBusinessApi("/api/settings/change-password", "POST");
  if (accessDenied) return accessDenied;
  try {
    const sessionUser = (await readSessionCookie());

    if (!sessionUser?.value) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized.",
        },
        { status: 401 }
      );
    }

    const userId = Number(sessionUser.value);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized.",
        },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const currentPassword = body?.currentPassword;
    const newPassword = body?.newPassword;

    if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          message: "Current password and new password are required.",
        },
        { status: 400 }
      );
    }

    const minimum = staffPasswordMinimum(request.nextUrl.hostname);
    if (!parseStaffLogin("account", newPassword, minimum)) {
      return NextResponse.json(
        {
          success: false,
          message: `Use at least ${minimum} characters and at most 72 bytes for the new password.`,
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "User account not found.",
        },
        { status: 404 }
      );
    }

    const currentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash
    );

    if (!currentPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Current password is incorrect.",
        },
        { status: 400 }
      );
    }

    const samePassword = await bcrypt.compare(
      newPassword,
      user.passwordHash
    );

    if (samePassword) {
      return NextResponse.json(
        {
          success: false,
          message:
            "New password must be different from the current password.",
        },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
      },
      select: { id: true },
    });

    // Audit log: successful password change only.
    // Never include passwords or password hashes in audit metadata.
    await writeAuditLog({
      userId: user.id,
      module: "AUTH",
      action: "CHANGE_PASSWORD",
      entity: "USER",
      entityId: user.id,
      description: "User changed their password successfully.",
    });

    const response = NextResponse.json({ success: true, message: "Password changed. Sign in again." });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  } catch (error) {
    console.error("Change password error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to change password.",
      },
      { status: 500 }
    );
  }
}