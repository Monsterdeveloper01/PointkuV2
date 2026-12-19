import { randomInt } from "node:crypto";
import { normalizeParticipantCode } from "@/core/participants";

const PIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateJudgePin(length = 6): string {
  let pin = "";
  for (let i = 0; i < length; i++) {
    pin += PIN_ALPHABET[randomInt(0, PIN_ALPHABET.length)];
  }
  return pin;
}

export type CreateEventValidation =
  | {
      ok: true;
      data: {
        title: string;
        description: string | null;
        eventDate: Date | null;
        moduleIds: string[];
        mode: "draft" | "checkout";
      };
    }
  | { ok: false; error: string };

export function validateCreateEventInput(input: {
  title?: unknown;
  description?: unknown;
  eventDate?: unknown;
  moduleIds?: unknown;
  mode?: unknown;
}): CreateEventValidation {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (title.length < 3 || title.length > 120) {
    return { ok: false, error: "Judul event harus 3–120 karakter." };
  }

  const rawDesc =
    typeof input.description === "string" ? input.description.trim() : "";
  if (rawDesc.length > 500) {
    return { ok: false, error: "Deskripsi event maksimal 500 karakter." };
  }

  let eventDate: Date | null = null;
  if (typeof input.eventDate === "string" && input.eventDate.trim()) {
    const parsed = new Date(input.eventDate.trim());
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Format tanggal event tidak valid." };
    }
    eventDate = parsed;
  }

  const rawModules = Array.isArray(input.moduleIds) ? input.moduleIds : [];
  const moduleIds = Array.from(
    new Set(
      rawModules
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  if (moduleIds.length === 0) {
    return { ok: false, error: "Pilih minimal 1 modul untuk event ini." };
  }

  const mode = input.mode === "checkout" ? "checkout" : "draft";

  return {
    ok: true,
    data: {
      title,
      description: rawDesc || null,
      eventDate,
      moduleIds,
      mode,
    },
  };
}

export function validateCategoryInput(input: {
  name?: unknown;
}): { ok: true; data: { name: string } } | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 60) {
    return { ok: false, error: "Nama jenjang/divisi harus 2–60 karakter." };
  }
  return { ok: true, data: { name } };
}

export function validateJudgeInput(input: {
  name?: unknown;
  categoryIds?: unknown;
}):
  | { ok: true; data: { name: string; categoryIds: string[] } }
  | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Nama juri harus 2–80 karakter." };
  }

  const rawIds = Array.isArray(input.categoryIds) ? input.categoryIds : [];
  const categoryIds = Array.from(
    new Set(
      rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  return { ok: true, data: { name, categoryIds } };
}

export function validateParticipantInput(input: {
  name?: unknown;
  code?: unknown;
  categoryId?: unknown;
}):
  | { ok: true; data: { name: string; code: string; categoryId: string } }
  | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 100) {
    return { ok: false, error: "Nama peserta harus 2–100 karakter." };
  }

  const categoryId =
    typeof input.categoryId === "string" ? input.categoryId.trim() : "";
  if (!categoryId) {
    return { ok: false, error: "Jenjang/divisi peserta wajib dipilih." };
  }

  const rawCode = typeof input.code === "string" ? input.code : "";
  const code = normalizeParticipantCode(rawCode);
  if (!/^[A-Z0-9][A-Z0-9-_]{0,23}$/.test(code)) {
    return {
      ok: false,
      error:
        "Kode peserta hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_) (maks 24 karakter).",
    };
  }

  return { ok: true, data: { name, code, categoryId } };
}
