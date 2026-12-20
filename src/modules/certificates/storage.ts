import crypto from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  MAX_IMAGE_DIMENSION,
  detectImageTypeFromBytes,
  getImageDimensions,
} from "@/core/payments/config";

export const MAX_CERTIFICATE_BG_BYTES = 8 * 1024 * 1024; // 8 MB

const CERTIFICATES_DIR = path.resolve(process.cwd(), "storage", "certificates");

function sanitizeFilename(raw: string): string | null {
  const base = path.basename(raw);
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) return null;
  return base;
}

function resolveContainedPath(filename: string): string | null {
  const safeName = sanitizeFilename(filename);
  if (!safeName) return null;
  const resolved = path.resolve(CERTIFICATES_DIR, safeName);
  if (!resolved.startsWith(CERTIFICATES_DIR + path.sep)) return null;
  return resolved;
}

export async function saveCertificateBgFile(
  eventId: string,
  buffer: Uint8Array
): Promise<
  | { filename: string; mime: string; width: number; height: number }
  | { error: string }
> {
  const detected = detectImageTypeFromBytes(buffer);
  if (!detected) {
    return {
      error: "File template harus berupa gambar asli (PNG, JPG/JPEG, atau WEBP).",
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
        "Dimensi gambar template tidak valid atau terlalu besar (maks. 8000×8000 px).",
    };
  }

  await mkdir(CERTIFICATES_DIR, { recursive: true });
  const safeEvent = eventId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "evt";
  const rand = crypto.randomBytes(8).toString("hex");
  const filename = `cert-${safeEvent}-${Date.now()}-${rand}.${detected.ext}`;
  const fullPath = resolveContainedPath(filename);
  if (!fullPath) {
    return { error: "Nama file tidak valid." };
  }

  await writeFile(fullPath, buffer);
  return {
    filename,
    mime: detected.mime,
    width: dims.width,
    height: dims.height,
  };
}

export async function readCertificateBgFile(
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

export async function removeCertificateBgFile(
  storedFilename: string | null | undefined
): Promise<void> {
  if (!storedFilename) return;
  const fullPath = resolveContainedPath(storedFilename);
  if (!fullPath) return;
  try {
    await unlink(fullPath);
  } catch {
    // Ignore if already removed
  }
}
