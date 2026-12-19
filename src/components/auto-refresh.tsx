"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Minimize2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function formatClock(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function AutoRefreshControl({
  intervalSeconds = 12,
}: {
  intervalSeconds?: number;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(true);
  const [isProjector, setIsProjector] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setLastUpdated(formatClock(new Date()));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const tick = () => {
      if (document.hidden) return;
      router.refresh();
      setLastUpdated(formatClock(new Date()));
    };

    const timer = window.setInterval(tick, intervalSeconds * 1000);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, intervalSeconds, router]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsProjector(active);
      document.body.classList.toggle("projector-mode", active);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.body.classList.remove("projector-mode");
    };
  }, []);

  async function toggleProjector() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        document.body.classList.add("projector-mode");
        setIsProjector(true);
      } else {
        await document.exitFullscreen();
        document.body.classList.remove("projector-mode");
        setIsProjector(false);
      }
    } catch {
      // Fallback visual toggle when browser denies fullscreen API
      setIsProjector((prev) => {
        const next = !prev;
        document.body.classList.toggle("projector-mode", next);
        return next;
      });
    }
  }

  function handleManualRefresh() {
    router.refresh();
    setLastUpdated(formatClock(new Date()));
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      {lastUpdated ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          Diperbarui: {lastUpdated}
        </span>
      ) : null}

      <button
        type="button"
        onClick={() => setEnabled((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-white px-2.5 text-xs font-medium text-[#2B2F36] transition-colors hover:bg-muted"
      >
        <span
          className={
            enabled
              ? "size-2 rounded-full bg-[#D6000D]"
              : "size-2 rounded-full bg-muted-foreground/40"
          }
        />
        Live Auto-Refresh: {enabled ? "ON" : "OFF"}
      </button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 bg-white text-[#2B2F36]"
        onClick={handleManualRefresh}
      >
        <RefreshCw className="size-3.5" />
        Muat Ulang
      </Button>

      <Button
        type="button"
        size="sm"
        className="h-8 gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
        onClick={toggleProjector}
      >
        {isProjector ? (
          <>
            <Minimize2 className="size-3.5" />
            Keluar Proyektor
          </>
        ) : (
          <>
            <Maximize2 className="size-3.5" />
            Mode Proyektor
          </>
        )}
      </Button>
    </div>
  );
}
