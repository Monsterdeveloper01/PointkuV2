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
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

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

  try {
    const user = await prisma.user.findUnique({
      where: { email: validated.data.email },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      return { ok: false, error: "Email atau password tidak sesuai." };
    }

    const match = await verifyPassword(
      validated.data.password,
      user.passwordHash
    );
    if (!match) {
      return { ok: false, error: "Email atau password tidak sesuai." };
    }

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
