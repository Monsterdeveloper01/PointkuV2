export const DEMO_USER_EMAIL = "demo@pointku.my.id";
export const DEMO_EVENT_ID = "pointku-live-demo-event";

export const DEMO_READ_ONLY_ERROR =
  "Mode Live Demo (Hanya Lihat) — daftar akun gratis untuk membuat & menyimpan perubahan.";

export function isDemoUserEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.trim().toLowerCase() === DEMO_USER_EMAIL);
}

export function isDemoEventId(eventId: string | null | undefined): boolean {
  return Boolean(eventId && eventId.trim() === DEMO_EVENT_ID);
}

/** Resolves the real public origin behind reverse proxies (Nginx / aaPanel). */
export function getPublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
    const proto = forwardedProto || "https";
    return `${proto}://${host}`;
  }

  if (process.env.NODE_ENV === "production") {
    return "https://pointku.my.id";
  }

  return new URL(request.url).origin;
}
