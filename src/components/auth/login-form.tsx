"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, LogIn } from "lucide-react";
import { loginAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await loginAction({ email, password, next: nextPath });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(result.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#2B2F36] sm:text-3xl">
          Selamat datang kembali
        </h1>
        <p className="text-sm text-muted-foreground">
          Masuk ke akun panitia untuk mengelola event, rubrik, dan leaderboard.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="panitia@organisasi.id"
            className="h-11 bg-white"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isPending}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">Password</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan password"
              className="h-11 bg-white pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Sembunyikan password" : "Lihat password"
              }
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-[#2B2F36]"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-[#D6000D]/30 bg-[#FEF2F2] px-3 py-2.5 text-sm text-[#B91C1C]"
          >
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={isPending}
          className="h-11 w-full gap-2 bg-[#2B468B] text-sm font-semibold text-white shadow-sm transition-transform duration-150 hover:bg-[#233A73] active:scale-[0.98]"
        >
          <LogIn className="size-4" />
          {isPending ? "Memproses..." : "Masuk ke Dashboard"}
        </Button>
      </form>

      <div className="space-y-3 border-t pt-5 text-sm">
        <p className="text-center text-muted-foreground">
          Belum punya akun panitia?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#2B468B] hover:underline"
          >
            Daftar &amp; pilih modul
          </Link>
        </p>

        <Link
          href="/juri"
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#2B468B]/30 bg-[#F8FAFC] px-4 py-2.5 text-xs font-medium text-[#2B2F36] transition-colors hover:border-[#D6000D]/40 hover:bg-[#FEF2F2]/60"
        >
          <KeyRound className="size-3.5 text-[#D6000D]" />
          Anda seorang juri? Masuk langsung dengan Kode PIN →
        </Link>
      </div>
    </div>
  );
}
