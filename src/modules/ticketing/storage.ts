import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  MAX_IMAGE_DIMENSION,
  detectImageTypeFromBytes,
  getImageDimensions,
} from "@/core/payments/config";

export const MAX_TICKET_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const TICKETING_DIR = path.resolve(process.cwd(), "storage", "ticketing");

function sanitizeFilename(raw: string): string | null {
  const base = path.basename(raw);
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) return null;
  return base;
}

function resolveContainedPath(filename: string): string | null {
  const safeName = sanitizeFilename(filename);
  if (!safeName) return null;
  const resolved = path.resolve(TICKETING_DIR, safeName);
  if (!resolved.startsWith(TICKETING_DIR + path.sep)) return null;
  return resolved;
}

export async function saveTicketingImageFile(
  prefix: "qris" | "proof" | "protest",
  scopeId: string,
  buffer: Uint8Array
): Promise<{ filename: string; mime: string } | { error: string }> {
  const detected = detectImageTypeFromBytes(buffer);
  if (!detected) {
    return {
      error: "File harus berupa gambar asli (PNG, JPG/JPEG, atau WEBP).",
    };
  }

  const dims = getImageDimensions(buffer, detected.ext);
  if (
    !dims ||
    dims.width <= 0 ||
    dims.height <= 0 ||
    dims.width > MAX_IMAGE_DIMENSION ||
    dims.height > MAX_IMAGE_DIMENSION
  ) {
    return {
      error:
        "Dimensi gambar tidak valid atau terlalu besar (maks. 8000×8000 px).",
    };
  }

  await mkdir(TICKETING_DIR, { recursive: true });
  const safeScope = scopeId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 20) || "evt";
  const rand = crypto.randomBytes(8).toString("hex");
  const filename = `${prefix}-${safeScope}-${Date.now()}-${rand}.${detected.ext}`;
  const fullPath = resolveContainedPath(filename);
  if (!fullPath) {
    return { error: "Nama file tidak valid." };
  }

  await writeFile(fullPath, buffer);
  return { filename, mime: detected.mime };
}

export async function readTicketingImageFile(
  storedFilename: string
): Promise<{ buffer: Buffer; mime: string } | null> {
  const fullPath = resolveContainedPath(storedFilename);
  if (!fullPath) return null;
  const safeName = path.basename(fullPath);

  try {
    const buffer = await readFile(fullPath);
    const detected = detectImageTypeFromBytes(buffer);
    const mime =
      detected?.mime ??
      (safeName.endsWith(".png")
        ? "image/png"
        : safeName.endsWith(".webp")
          ? "image/webp"
          : "image/jpeg");
    return { buffer, mime };
  } catch {
    return null;
  }
}
