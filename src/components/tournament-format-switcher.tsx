"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { GitFork, Layers, Table2 } from "lucide-react";
import { saveTournamentSettingsAction } from "@/app/events/[id]/bracket/group-actions";
import type { TournamentFormat } from "@/modules/bracket/group-stage";
import { cn } from "@/lib/utils";

const FORMAT_OPTIONS: {
  value: TournamentFormat;
  label: string;
  desc: string;
  icon: typeof GitFork;
}[] = [
  {
    value: "KNOCKOUT",
    label: "Gugur Langsung",
    desc: "Bagan bracket saja",
    icon: GitFork,
  },
  {
    value: "ROUND_ROBIN",
    label: "Liga / Round-Robin",
    desc: "Grup & klasemen saja",
    icon: Table2,
  },
  {
    value: "GROUP_KNOCKOUT",
    label: "Fase Grup → Gugur",
    desc: "Grup lalu lolos ke bracket",
    icon: Layers,
  },
];

export function TournamentFormatSwitcher({
  eventId,
  categoryId,
  currentFormat,
  pointsWin,
  pointsDraw,
  pointsLoss,
  advancePerGroup,
}: {
  eventId: string;
  categoryId: string;
  currentFormat: TournamentFormat;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  advancePerGroup: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSelect(nextFormat: TournamentFormat) {
    if (nextFormat === currentFormat || isPending) return;
    startTransition(async () => {
      const res = await saveTournamentSettingsAction(eventId, categoryId, {
        tournamentFormat: nextFormat,
        pointsWin,
        pointsDraw,
        pointsLoss,
        advancePerGroup,
      });
      if (res.ok) {
        const nextTab = nextFormat === "KNOCKOUT" ? "bracket" : "groups";
        router.replace(
          `/events/${eventId}/bracket?categoryId=${categoryId}&tab=${nextTab}`
        );
        router.refresh();
      }
    });
  }

  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {FORMAT_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = opt.value === currentFormat;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={isPending}
            onClick={() => handleSelect(opt.value)}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all disabled:opacity-60",
              active
                ? "border-[#2B468B] bg-[#EEF2FA] text-[#2B468B] ring-1 ring-[#2B468B]/20"
                : "border-border bg-white text-[#2B2F36] hover:border-[#2B468B]/40 hover:bg-[#F8FAFC]"
            )}
          >
            <div
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-lg",
                active ? "bg-[#2B468B] text-white" : "bg-muted text-muted-foreground"
              )}
            >
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{opt.label}</p>
              <p
                className={cn(
                  "truncate text-[11px]",
                  active ? "text-[#2B468B]/80" : "text-muted-foreground"
                )}
              >
                {opt.desc}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
