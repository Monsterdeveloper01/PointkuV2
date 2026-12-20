"use server";

import type { ActionResult } from "@/app/events/actions";

/**
 * Direct simulated activation has been disabled.
 * Add-on modules now require Bank Jago transfer proof upload via
 * POST /api/events/[id]/modules/addon-order and approval by the central admin.
 */
export async function addEventModulesAction(): Promise<
  ActionResult<{ addedCount: number; addedTotal: number }>
> {
  return {
    ok: false,
    error:
      "Pembayaran add-on wajib melalui upload bukti transfer dan menunggu verifikasi admin pusat.",
  };
}
