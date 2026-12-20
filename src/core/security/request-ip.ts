import { headers } from "next/headers";

/**
 * Extracts client IP from standard reverse-proxy headers (aaPanel/Nginx/Cloudflare).
 */
export async function getRequestClientIp(): Promise<string> {
  const h = await headers();
  const cfIp = h.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}
