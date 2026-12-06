export function staffPasswordMinimum(hostname: string) {
  const loopback = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  return process.env.NODE_ENV === "development" && loopback ? 4 : 12;
}

export function parseStaffLogin(username: unknown, password: unknown, minimum: 4 | 12 = 12) {
  if (typeof username !== "string" || typeof password !== "string") return null;
  const name = username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(name) || Array.from(password).length < minimum ||
      new TextEncoder().encode(password).length > 72 || /[\p{Cc}\p{Cf}]/u.test(password) || !/\S/u.test(password)) return null;
  return { username: name, password };
}
