export const PAYMENT_BANK_INFO = {
  bankName: "Bank Jago",
  accountNumber: "108049309555",
  accountHolder: "Farel Fadlillah",
} as const;

export const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_DIMENSION = 8000; // Prevents image decompression bombs

const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function isAllowedUploadMeta(filename: string, mimeType: string): boolean {
  const lowerName = filename.trim().toLowerCase();
  const dotIdx = lowerName.lastIndexOf(".");
  if (dotIdx === -1) return false;
  const ext = lowerName.slice(dotIdx);
  if (!ALLOWED_EXTENSIONS.has(ext)) return false;
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) return false;
  return true;
}

export function getImageDimensions(
  buffer: Uint8Array,
  ext: "png" | "jpg" | "webp"
): { width: number; height: number } | null {
  try {
    if (ext === "png") {
      if (buffer.length < 24) return null;
      const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
      return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
    }

    if (ext === "jpg") {
      let i = 2;
      while (i + 9 < buffer.length) {
        if (buffer[i] !== 0xff) {
          i += 1;
          continue;
        }
        const marker = buffer[i + 1];
        if (marker === 0xd8 || marker === 0xd9) {
          i += 2;
          continue;
        }
        const len = (buffer[i + 2] << 8) | buffer[i + 3];
        if (len < 2 || i + 2 + len > buffer.length) return null;
        // SOF0 / SOF1 / SOF2 markers carry dimensions
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          const height = (buffer[i + 5] << 8) | buffer[i + 6];
          const width = (buffer[i + 7] << 8) | buffer[i + 8];
          return { width, height };
        }
        i += 2 + len;
      }
      return null;
    }

    if (ext === "webp") {
      if (buffer.length < 30) return null;
      const chunk = String.fromCharCode(
        buffer[12],
        buffer[13],
        buffer[14],
        buffer[15]
      );
      if (chunk === "VP8X" && buffer.length >= 30) {
        const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
        const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
        return { width, height };
      }
      if (chunk === "VP8 " && buffer.length >= 30) {
        const width = ((buffer[26] | (buffer[27] << 8)) & 0x3fff);
        const height = ((buffer[28] | (buffer[29] << 8)) & 0x3fff);
        return { width, height };
      }
      if (chunk === "VP8L" && buffer.length >= 25) {
        const b1 = buffer[21];
        const b2 = buffer[22];
        const b3 = buffer[23];
        const b4 = buffer[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return { width, height };
      }
      return null;
    }
  } catch {
    return null;
  }
  return null;
}

export type PaymentStatus = "UNPAID" | "PENDING" | "APPROVED" | "REJECTED";

export function getPaymentStatusLabel(status: string): string {
  switch (status) {
    case "PENDING":
      return "Menunggu Verifikasi Admin";
    case "APPROVED":
      return "Disetujui";
    case "REJECTED":
      return "Ditolak";
    default:
      return "Belum Dibayar";
  }
}

export function detectImageTypeFromBytes(
  buffer: Uint8Array
): { ext: "png" | "jpg" | "webp"; mime: string } | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // WEBP: "RIFF".... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}
