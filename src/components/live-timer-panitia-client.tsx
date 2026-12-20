"use client";

import { recordTimerLogAction } from "@/app/events/[id]/timer/actions";
import {
  LiveTimerPanel,
  type LiveTimerLogSummary,
  type LiveTimerParticipant,
} from "@/components/live-timer-panel";
import type { TimerConfigDTO } from "@/modules/rubric/timer";

export function LiveTimerPanitiaClient({
  eventId,
  categoryName,
  config,
  participants,
  recentLogs,
}: {
  eventId: string;
  categoryName: string;
  config: TimerConfigDTO;
  participants: LiveTimerParticipant[];
  recentLogs: LiveTimerLogSummary[];
}) {
  return (
    <LiveTimerPanel
      key={config.categoryId}
      storageKeyPrefix={`pointku-panitia-timer:${eventId}`}
      categoryName={categoryName}
      config={config}
      participants={participants}
      recentLogs={recentLogs}
      onSaveTimer={(input) => recordTimerLogAction(eventId, input)}
    />
  );
}
