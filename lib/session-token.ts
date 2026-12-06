import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session_user";
export const SESSION_TTL = 8 * 60 * 60;

function key() {
  const secret = process.env.AIGLOBAL_SESSION_SECRET ?? "";
  return /^[a-f0-9]{64}$/i.test(secret) ? Buffer.from(secret, "hex") : null;
}

function signature(secret: Buffer, payload: string) {
  return createHmac("sha256", secret).update("aiglobal-session:" + payload).digest();
}

export function createSession(userId: number, version = 0) {
  const secret = key();
  if (!secret || !Number.isSafeInteger(userId) || userId < 1 || !Number.isSafeInteger(version) || version < 0) {
    throw new Error("Session configuration is unavailable.");
  }
  const payload = "v2." + userId + "." + (Math.floor(Date.now() / 1000) + SESSION_TTL) + "." + version;
  return payload + "." + signature(secret, payload).toString("hex");
}

export function verifySession(token?: string): number | null {
  const secret = key();
  if (!secret || !token || token.length > 120) return null;
  const m = /^(v1|v2)\.([1-9][0-9]{0,15})\.([0-9]{1,12})(?:\.([0-9]{1,10}))?\.([a-f0-9]{64})$/.exec(token);
  if (!m) return null;
  if ((m[1] === "v2") !== (m[4] !== undefined)) return null;
  const id = Number(m[2]);
  const expires = Number(m[3]);
  if (!Number.isSafeInteger(id) || expires <= Math.floor(Date.now() / 1000)) return null;
  const payload = token.slice(0, -65);
  return timingSafeEqual(signature(secret, payload), Buffer.from(m[5], "hex")) ? id : null;
}

export function sessionMatchesVersion(token: string | undefined, version: number) {
  if (!token || verifySession(token) === null) return false;
  const parts = token.split(".");
  return (parts[0] === "v2" ? Number(parts[3]) : 0) === version;
}