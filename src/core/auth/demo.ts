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
