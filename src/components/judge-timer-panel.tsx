"use client";

import { useState } from "react";
import { submitJudgeTimerLogAction } from "@/app/juri/actions";
import {
  LiveTimerPanel,
  type LiveTimerLogSummary,
  type LiveTimerParticipant,
} from "@/components/live-timer-panel";
import { Button } from "@/components/ui/button";
import type { TimerConfigDTO } from "@/modules/rubric/timer";

export interface JudgeTimerCategoryItem {
  id: string;
  name: string;
  config: TimerConfigDTO;
  participants: LiveTimerParticipant[];
  recentLogs: LiveTimerLogSummary[];
}

export function JudgeTimerPanel({
  eventId,
  categories,
}: {
  eventId: string;
  categories: JudgeTimerCategoryItem[];
}) {
  const [activeCatId, setActiveCatId] = useState(categories[0]?.id ?? "");
  const active =
    categories.find((c) => c.id === activeCatId) ?? categories[0] ?? null;

  if (!active) {
    return (
      <p className="rounded-xl border border-dashed bg-white py-10 text-center text-sm text-muted-foreground">
        Belum ada jenjang yang dapat diakses untuk Timer Lapangan.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <Button
            key={cat.id}
            type="button"
            size="sm"
            variant={cat.id === active.id ? "default" : "outline"}
            className={
              cat.id === active.id
                ? "bg-[#2B468B] text-white hover:bg-[#233A73]"
                : "bg-white"
            }
            onClick={() => setActiveCatId(cat.id)}
          >
            {cat.name}
          </Button>
        ))}
      </div>

      <LiveTimerPanel
        key={active.id}
        storageKeyPrefix={`pointku-judge-timer:${eventId}`}
        categoryName={active.name}
        config={active.config}
        participants={active.participants}
        hideParticipantName
        recentLogs={active.recentLogs}
        onSaveTimer={(input) => submitJudgeTimerLogAction(input)}
      />
    </div>
  );
}
