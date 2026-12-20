"use client";

import { useState } from "react";
import { ClipboardCheck, GitFork, MinusCircle, QrCode, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

type JudgeTabKey = "rubric" | "penalty" | "bracket" | "timer" | "gate";

export function JudgeRubricPenaltyTabs({
  rubricPanel,
  penaltyPanel,
  bracketPanel,
  timerPanel,
  gatePanel,
  defaultTab,
}: {
  rubricPanel?: React.ReactNode;
  penaltyPanel?: React.ReactNode;
  bracketPanel?: React.ReactNode;
  timerPanel?: React.ReactNode;
  gatePanel?: React.ReactNode;
  defaultTab?: JudgeTabKey;
}) {
  const firstTab: JudgeTabKey =
    defaultTab ??
    (rubricPanel
      ? "rubric"
      : timerPanel
        ? "timer"
        : penaltyPanel
          ? "penalty"
          : bracketPanel
            ? "bracket"
            : "gate");
  const [tab, setTab] = useState<JudgeTabKey>(firstTab);

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap rounded-xl border bg-white p-1 shadow-xs">
        {rubricPanel ? (
          <button
            type="button"
            onClick={() => setTab("rubric")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "rubric"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ClipboardCheck className="size-4" />
            Penilaian Rubrik
          </button>
        ) : null}
        {timerPanel ? (
          <button
            type="button"
            onClick={() => setTab("timer")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "timer"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Timer className="size-4" />
            Timer Lapangan
          </button>
        ) : null}
        {penaltyPanel ? (
          <button
            type="button"
            onClick={() => setTab("penalty")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "penalty"
                ? "bg-[#D6000D] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MinusCircle className="size-4" />
            Input Penalti
          </button>
        ) : null}
        {bracketPanel ? (
          <button
            type="button"
            onClick={() => setTab("bracket")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "bracket"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <GitFork className="size-4" />
            Skor Bracket
          </button>
        ) : null}
        {gatePanel ? (
          <button
            type="button"
            onClick={() => setTab("gate")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "gate"
                ? "bg-[#2B468B] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <QrCode className="size-4" />
            Scan Tiket Gate
          </button>
        ) : null}
      </div>

      {tab === "rubric" && rubricPanel
        ? rubricPanel
        : tab === "timer" && timerPanel
          ? timerPanel
          : tab === "penalty" && penaltyPanel
            ? penaltyPanel
            : tab === "bracket" && bracketPanel
              ? bracketPanel
              : gatePanel}
    </div>
  );
}
