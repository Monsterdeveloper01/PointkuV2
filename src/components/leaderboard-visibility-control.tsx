"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Eye, EyeOff, Save } from "lucide-react";
import { updateLeaderboardVisibilityAction } from "@/app/events/[id]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function LeaderboardVisibilityControl({
  eventId,
  initialIsPublic,
  initialPublishAt,
}: {
  eventId: string;
  initialIsPublic: boolean;
  initialPublishAt: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [publishAtLocal, setPublishAtLocal] = useState(() =>
    toDateTimeLocalValue(initialPublishAt)
  );
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const [nowMs] = useState(() => Date.now());
  const scheduledDate =
    isPublic && publishAtLocal ? new Date(publishAtLocal) : null;
  const isScheduledFuture =
    scheduledDate !== null &&
    !Number.isNaN(scheduledDate.getTime()) &&
    scheduledDate.getTime() > nowMs;

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const publishAtIso =
      isPublic && publishAtLocal ? new Date(publishAtLocal).toISOString() : null;

    startTransition(async () => {
      const result = await updateLeaderboardVisibilityAction(eventId, {
        isPublic,
        publishAt: publishAtIso,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setMessage({
        type: "success",
        text: isPublic
          ? publishAtIso
            ? "Pengaturan jadwal publikasi Live Leaderboard tersimpan."
            : "Live Leaderboard sekarang terbuka untuk publik."
          : "Live Leaderboard disembunyikan dari publik.",
      });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isPublic ? (
              <Eye className="size-4 text-[#2B468B]" />
            ) : (
              <EyeOff className="size-4 text-muted-foreground" />
            )}
            <CardTitle className="text-base">
              Akses Publik Live Leaderboard
            </CardTitle>
          </div>
          {!isPublic ? (
            <Badge variant="secondary">Disembunyikan</Badge>
          ) : isScheduledFuture ? (
            <Badge className="bg-amber-600 text-white">Terjadwal</Badge>
          ) : (
            <Badge className="bg-[#D6000D] text-white">Publik Live</Badge>
          )}
        </div>
        <CardDescription>
          Atur apakah penonton dan peserta bisa melihat peringkat lomba di
          halaman <strong>/leaderboard</strong>, atau jadwalkan waktu buka
          otomatisnya.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <label
            htmlFor="leaderboard-public-toggle"
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-[#F8FAFC] p-3 text-sm font-medium"
          >
            <Checkbox
              id="leaderboard-public-toggle"
              checked={isPublic}
              onCheckedChange={(checked) => setIsPublic(checked === true)}
              disabled={isPending}
            />
            Tampilkan Live Leaderboard ke publik
          </label>

          {isPublic ? (
            <div className="space-y-1.5">
              <Label
                htmlFor="leaderboard-publish-at"
                className="flex items-center gap-1.5 text-sm"
              >
                <CalendarClock className="size-4 text-[#2B468B]" />
                Jadwal Buka Otomatis{" "}
                <span className="font-normal text-muted-foreground">
                  (opsional — kosongkan untuk langsung dibuka)
                </span>
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="leaderboard-publish-at"
                  type="datetime-local"
                  value={publishAtLocal}
                  onChange={(e) => setPublishAtLocal(e.target.value)}
                  disabled={isPending}
                  className="max-w-xs"
                />
                {publishAtLocal ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPublishAtLocal("")}
                    disabled={isPending}
                  >
                    Hapus Jadwal
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {message ? (
            <p
              role={message.type === "error" ? "alert" : "status"}
              className={
                message.type === "error"
                  ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700"
              }
            >
              {message.text}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
