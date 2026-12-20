"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LogOut, UserCheck } from "lucide-react";
import { leaveJudgePortalAction } from "@/app/juri/actions";
import { DemoJudgeTour } from "@/components/demo-judge-tour";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function JudgeHeader({
  eventTitle,
  judgeName,
  isDemoMode = false,
}: {
  eventTitle: string;
  judgeName: string;
  isDemoMode?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleLeave() {
    startTransition(async () => {
      await leaveJudgePortalAction();
      router.push("/juri");
      router.refresh();
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/juri"
            className="flex shrink-0 items-center gap-2 font-bold tracking-tight text-foreground"
          >
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={28}
              height={28}
              className="size-7 rounded-md object-contain"
              priority
            />
            <span className="text-base text-[#2B2F36]">
              Point<span className="text-[#2B468B]">Ku</span>
            </span>
          </Link>

          <Badge
            variant="secondary"
            className="hidden shrink-0 border border-[#2B468B]/20 bg-[#EEF2FA] text-[10px] font-semibold text-[#2B468B] sm:inline-flex"
          >
            Portal Juri
          </Badge>

          <span className="hidden h-4 w-px bg-border md:inline-block" />
          <span className="hidden truncate text-sm font-medium text-muted-foreground md:inline">
            {eventTitle}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#2B2F36] sm:flex">
            <UserCheck className="size-3.5 text-[#2B468B]" />
            <span className="max-w-[160px] truncate">{judgeName}</span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleLeave}
            disabled={isPending}
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </Button>
        </div>
      </div>

      {isDemoMode ? (
        <>
          <DemoJudgeTour />
          <div className="border-t border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 sm:px-6">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Mode Demo Portal Juri (Hanya Lihat)</strong> — Coba pilih
              No. Urut peserta, isi skor, Timer Lapangan, atau Skor Bracket.
              Perubahan tidak disimpan ke database.
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/demo/demolive"
                className="rounded-md border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2B2F36] hover:bg-amber-100"
              >
                ← Dashboard Demo
              </Link>
              <a
                href="/demo/exit?to=/register"
                className="rounded-md bg-[#2B468B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#233A73]"
              >
                Buat Event Asli →
              </a>
            </div>
          </div>
        </div>
        </>
      ) : null}
    </header>
  );
}
