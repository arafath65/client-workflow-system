import { NextRequest, NextResponse } from "next/server";
import { loadBusinessActor } from "@/lib/business-access";
import { allowsRoute, isBusinessApiPath } from "@/lib/access-routes";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";

const publicPaths = new Set([
  "/", "/login", "/api/auth/login", "/api/auth/logout",
  "/favicon.ico", "/ai-global-logo.png", "/login-background.jpg",
  "/file.svg", "/globe.svg", "/next.svg", "/vercel.svg", "/window.svg",
]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  // ChatBiz uses its dedicated secret instead of a staff session.
  if (path === "/api/integrations/chatbiz/enquiries" && request.method === "POST") return NextResponse.next();
  if (publicPaths.has(path) || path.startsWith("/_next/static/") || path === "/_next/image" ||
      (process.env.NODE_ENV === "development" && path === "/_next/webpack-hmr")) {
    return NextResponse.next();
  }
  const api = isBusinessApiPath(path);
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const id = verifySession(token);
  const reject = (status: number, message: string) => api
    ? NextResponse.json({ success: false, message }, { status, headers: { "Cache-Control": "no-store" } })
    : status === 503 ? new NextResponse(message, { status, headers: { "Cache-Control": "no-store" } })
    : NextResponse.redirect(new URL(status === 401 ? "/login" : "/access-denied", request.url), status === 401 ? 307 : 303);
  if (id === null) return reject(401, "Sign in to continue.");
  try {
    const actor = await loadBusinessActor(id, token);
    if (!actor) return reject(401, "Sign in to continue.");
    if (!allowsRoute(actor,path,request.method)) return reject(403, "You do not have permission for this action.");
    return NextResponse.next();
  } catch {
    return reject(503, "Unable to verify your access. Please try again.");
  }
}
