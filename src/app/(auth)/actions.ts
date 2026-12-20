"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createAuthSession,
  destroyAuthSession,
  hashPassword,
  verifyPassword,
} from "@/core/auth/session";
import {
  validateLoginInput,
  validateRegisterInput,
} from "@/core/auth/validation";
import {
  checkRateLimit,
  clearRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const DUMMY_PASSWORD_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8l1Q.7fY3Q2z8vZ5bH1N9kM4pR6tGa";

export type AuthActionResult = { ok: true; redirectTo: string } | { ok: false; error: string };

function safeNextPath(raw: string | undefined, fallback: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}

export async function registerAction(input: {
  name: string;
  email: string;
  password: string;
  organizationName?: string;
  selectedModuleIds?: string[];
}): Promise<AuthActionResult> {
  const validated = validateRegisterInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const ip = await getRequestClientIp();
  const registerLimitKey = `register:${ip}`;
  const registerCheck = checkRateLimit(registerLimitKey, 5);
  if (!registerCheck.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan pendaftaran. Silakan tunggu ${formatWaitTime(registerCheck.retryAfterSeconds)}.`,
    };
  }
  recordRateLimitHit(registerLimitKey, FIFTEEN_MINUTES_MS);

  const cleanModuleIds = Array.isArray(input.selectedModuleIds)
    ? Array.from(
        new Set(
          input.selectedModuleIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim())
            .filter(Boolean)
        )
      )
    : [];

  try {
    const passwordHash = await hashPassword(validated.data.password);
    const user = await prisma.user.create({
      data: {
        name: validated.data.name,
        email: validated.data.email,
        passwordHash,
        organizationName: validated.data.organizationName,
      },
      select: { id: true },
    });

    await createAuthSession(user.id);
    revalidatePath("/");
    revalidatePath("/dashboard");

    const redirectTo =
      cleanModuleIds.length > 0
        ? `/events/new?modules=${encodeURIComponent(cleanModuleIds.join(","))}`
        : "/onboarding/modules";
    return { ok: true, redirectTo };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
      };
    }
    console.error("registerAction error:", error);
    return { ok: false, error: "Gagal mendaftar akun. Coba lagi nanti." };
  }
}

export async function loginAction(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<AuthActionResult> {
  const validated = validateLoginInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const ip = await getRequestClientIp();
  const ipKey = `login-ip:${ip}`;
  const pairKey = `login:${ip}:${validated.data.email}`;

  const ipCheck = checkRateLimit(ipKey, 20);
  if (!ipCheck.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan masuk. Coba lagi dalam ${formatWaitTime(ipCheck.retryAfterSeconds)}.`,
    };
  }

  const pairCheck = checkRateLimit(pairKey, 5);
  if (!pairCheck.allowed) {
    return {
      ok: false,
      error: `Akun sementara terkunci karena terlalu banyak percobaan gagal. Coba lagi dalam ${formatWaitTime(pairCheck.retryAfterSeconds)}.`,
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: validated.data.email },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      // Constant-time mitigation against timing-based email enumeration
      await verifyPassword(validated.data.password, DUMMY_PASSWORD_HASH);
      recordRateLimitHit(ipKey, FIFTEEN_MINUTES_MS);
      recordRateLimitHit(pairKey, FIFTEEN_MINUTES_MS);
      return { ok: false, error: "Email atau password tidak sesuai." };
    }

    const match = await verifyPassword(
      validated.data.password,
      user.passwordHash
    );
    if (!match) {
      recordRateLimitHit(ipKey, FIFTEEN_MINUTES_MS);
      recordRateLimitHit(pairKey, FIFTEEN_MINUTES_MS);
      return { ok: false, error: "Email atau password tidak sesuai." };
    }

    clearRateLimit(pairKey);
    await createAuthSession(user.id);
    revalidatePath("/");
    return { ok: true, redirectTo: safeNextPath(input.next, "/dashboard") };
  } catch (error) {
    console.error("loginAction error:", error);
    return { ok: false, error: "Gagal masuk ke akun. Coba lagi nanti." };
  }
}

export async function logoutAction(): Promise<void> {
  await destroyAuthSession();
  revalidatePath("/");
  redirect("/");
}
