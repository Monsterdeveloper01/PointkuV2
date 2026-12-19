"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck, UserCheck } from "lucide-react";
import { enterJudgePortalAction } from "@/app/juri/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function JudgeLoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pin, setPin] = useState("");
  const [judgeName, setJudgeName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await enterJudgePortalAction({ pin, judgeName });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D6000D]/25 bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C]">
          <KeyRound className="size-3" />
          Akses Cepat Tanpa Akun
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#2B2F36] sm:text-3xl">
          Portal Juri &amp; Wasit
        </h1>
        <p className="text-sm text-muted-foreground">
          Masukkan Kode PIN lomba dari panitia dan nama lengkap sesuai yang
          terdaftar di <strong>Master Juri</strong>.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="judge-pin">Kode PIN Event</Label>
          <Input
            id="judge-pin"
            placeholder="Contoh: A7K9M2"
            className="h-11 bg-white font-mono text-base uppercase tracking-[0.2em]"
            value={pin}
            onChange={(e) => setPin(e.target.value.toUpperCase())}
            disabled={isPending}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="judge-name">Nama Juri / Wasit</Label>
          <div className="relative">
            <Input
              id="judge-name"
              placeholder="Contoh: Budi Santoso"
              className="h-11 bg-white pr-10"
              value={judgeName}
              onChange={(e) => setJudgeName(e.target.value)}
              disabled={isPending}
              required
            />
            <UserCheck className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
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
          {isPending ? "Memverifikasi..." : "Masuk & Mulai Menilai"}
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="space-y-3 border-t pt-5 text-sm">
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-[#2B468B]" />
          Skor tersimpan langsung &amp; terverifikasi sesuai jenjang Anda.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
          <Link
            href="/leaderboard"
            className="font-semibold text-[#D6000D] hover:underline"
          >
            Lihat Live Leaderboard
          </Link>
          <span className="text-muted-foreground">·</span>
          <Link
            href="/login"
            className="font-semibold text-[#2B468B] hover:underline"
          >
            Masuk sebagai Panitia
          </Link>
        </div>
      </div>
    </div>
  );
}
