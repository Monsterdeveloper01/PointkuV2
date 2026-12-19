"use client";

import { useState } from "react";
import { ClipboardCheck, GitFork, MinusCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type JudgeTabKey = "rubric" | "penalty" | "bracket";

export function JudgeRubricPenaltyTabs({
  rubricPanel,
  penaltyPanel,
  bracketPanel,
  defaultTab,
}: {
  rubricPanel?: React.ReactNode;
  penaltyPanel?: React.ReactNode;
  bracketPanel?: React.ReactNode;
  defaultTab?: JudgeTabKey;
}) {
  const firstTab: JudgeTabKey =
    defaultTab ??
    (rubricPanel ? "rubric" : penaltyPanel ? "penalty" : "bracket");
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
      </div>

      {tab === "rubric" && rubricPanel
        ? rubricPanel
        : tab === "penalty" && penaltyPanel
          ? penaltyPanel
          : bracketPanel}
    </div>
  );
}
