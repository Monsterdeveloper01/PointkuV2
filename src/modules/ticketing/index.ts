import { randomBytes } from "node:crypto";

export const TICKET_MODULE_SLUG = "ticketing-qr";

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu Verifikasi",
  APPROVED: "Disetujui / Lunas",
  REJECTED: "Ditolak",
};

export const TICKET_ITEM_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Aktif / Belum Digunakan",
  USED: "Sudah Digunakan",
  VOID: "Dibatalkan",
};

export const PROTEST_CATEGORY_LABELS: Record<string, string> = {
  SCORE_ERROR: "Salah Input Nilai",
  TIME_PENALTY: "Penalti Waktu",
  OTHER: "Lainnya",
};

export const PROTEST_STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu",
  IN_REVIEW: "Sedang Ditinjau",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
};

export interface TicketOrderItemSummary {
  tierId: string;
  tierName: string;
  unitPrice: number;
  qty: number;
  subtotal: number;
}

export function generateOrderToken(): string {
  return randomBytes(16).toString("base64url");
}

export function generateTicketToken(): string {
  return randomBytes(18).toString("base64url");
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTicketCode(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `PK-${code}`;
}

export function isValidTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(token.trim());
}

export function normalizeTicketCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function parseOrderItemsSummary(raw: unknown): TicketOrderItemSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: TicketOrderItemSummary[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const obj = row as Record<string, unknown>;
    const tierId = typeof obj.tierId === "string" ? obj.tierId : "";
    const tierName = typeof obj.tierName === "string" ? obj.tierName : "Tiket";
    const unitPrice = Number(obj.unitPrice) || 0;
    const qty = Math.max(0, Math.floor(Number(obj.qty) || 0));
    const subtotal = Number(obj.subtotal) || unitPrice * qty;
    if (tierId && qty > 0) {
      out.push({ tierId, tierName, unitPrice, qty, subtotal });
    }
  }
  return out;
}

export function buildWhatsappTicketMessage(params: {
  buyerName: string;
  eventTitle: string;
  ticketUrl: string;
}): string {
  return [
    `Halo ${params.buyerName},`,
    `Terima kasih! Pembayaran tiket Anda untuk *${params.eventTitle}* telah disetujui panitia.`,
    "",
    `Berikut link E-Ticket resmi Anda:`,
    params.ticketUrl,
    "",
    "Tunjukkan QR Code (atau kode pendek cadangan) di pintu masuk saat check-in.",
  ].join("\n");
}
