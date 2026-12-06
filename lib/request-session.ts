import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";

export async function readSessionCookie(): Promise<{ value: string } | undefined> {
  const id = verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  return id === null ? undefined : { value: String(id) };
}