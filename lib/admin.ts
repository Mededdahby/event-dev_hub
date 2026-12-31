import { timingSafeEqual } from "node:crypto";

/**
 * Optional admin guard.
 * If ADMIN_API_TOKEN is set, write requests must send a matching
 * `x-admin-token` header. If it is not set, writes are allowed
 * (the app works out of the box; set the token to lock it down).
 */
export function isAdminAuthorized(headers: Headers): boolean {
  const token = process.env.ADMIN_API_TOKEN;
  if (!token) return true;
  const provided = headers.get("x-admin-token");
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
