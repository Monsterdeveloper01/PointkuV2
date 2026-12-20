import { randomBytes } from "node:crypto";

/** Generates a 22-char URL-safe cryptographic capability token (128-bit entropy). */
export function generateRecapToken(): string {
  return randomBytes(16).toString("base64url");
}

export function isValidRecapTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(token.trim());
}

export function buildRecapUrl(token: string, origin?: string): string {
  const base = (origin || "https://pointku.my.id").replace(/\/+$/, "");
  return `${base}/rekap/${encodeURIComponent(token)}`;
}
