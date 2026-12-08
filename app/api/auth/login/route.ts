import { createSession, SESSION_COOKIE, SESSION_TTL } from "@/lib/session-token";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { loadBusinessActor } from "@/lib/business-access";
import { allowsRoute } from "@/lib/access-routes";
import { loginDestinations } from "@/lib/login-destinations";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Username and password are required.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: {
        username,
      },
      select: { id: true, passwordHash: true, loginDisabled: true, sessionVersion: true, staff: { select: { status: true } } },
    });

    if (!user || user.loginDisabled || user.staff?.status === false) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid username or password.",
        },
        { status: 401 }
      );
    }

    const passwordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid username or password.",
        },
        { status: 401 }
      );
    }

    const token = createSession(user.id, user.sessionVersion);
    const actor = await loadBusinessActor(user.id, token);
    if (!actor) return NextResponse.json({ success: false, message: "Invalid username or password." }, { status: 401 });
    const landing = loginDestinations.find((path) => allowsRoute(actor, path, "GET")) ?? "/access-denied";
    const response = NextResponse.json({
      success: true,
      message: "Login successful.",
      landing,
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL,
    });

    return response;
  } catch (error) {
    console.error("LOGIN API ERROR:", error);

    return NextResponse.json(
        { message: "Unable to process login." },
        { status: 500 }
    );
}
}
