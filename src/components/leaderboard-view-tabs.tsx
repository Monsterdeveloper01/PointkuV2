"use client";

import { useState } from "react";
import { Award, ListOrdered } from "lucide-react";
import { cn } from "@/lib/utils";

export function LeaderboardViewTabs({
  standingsContent,
  awardsContent,
}: {
  standingsContent: React.ReactNode;
  awardsContent: React.ReactNode;
}) {
  const [view, setView] = useState<"standings" | "awards">("standings");

  return (
    <div className="space-y-4">
      <div className="projector-hide inline-flex rounded-xl border bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setView("standings")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
            view === "standings"
              ? "bg-[#2B468B] text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <ListOrdered className="size-4" />
          Klasemen Keseluruhan
        </button>
        <button
          type="button"
          onClick={() => setView("awards")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
            view === "awards"
              ? "bg-[#2B468B] text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Award className="size-4" />
          Rekap Juara &amp; Gelar
        </button>
      </div>

      {view === "standings" ? standingsContent : awardsContent}
    </div>
  );
}
