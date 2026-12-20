/**
 * Returns true if the event is unlocked for full panitia operations:
 * either already ACTIVE (including legacy events created before manual payment)
 * or explicitly APPROVED by admin.
 */
export function isEventPaymentUnlocked(event: {
  status: string;
  paymentStatus: string;
}): boolean {
  return event.status === "ACTIVE" || event.paymentStatus === "APPROVED";
}

export const PAYMENT_LOCKED_ERROR =
  "Event masih terkunci karena pembayaran belum disetujui admin. Selesaikan pembayaran terlebih dahulu.";
