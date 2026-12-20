"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ImageIcon,
  MessageSquareWarning,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PROTEST_CATEGORY_LABELS,
  PROTEST_STATUS_LABELS,
} from "@/modules/ticketing";

export interface RekapProtestItem {
  id: string;
  category: string;
  message: string;
  evidenceUrl: string | null;
  status: string;
  officialResponse: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

const PROTEST_CATEGORIES = [
  { value: "SCORE_ERROR", label: PROTEST_CATEGORY_LABELS.SCORE_ERROR },
  { value: "TIME_PENALTY", label: PROTEST_CATEGORY_LABELS.TIME_PENALTY },
  { value: "OTHER", label: PROTEST_CATEGORY_LABELS.OTHER },
] as const;

function formatDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}h ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "ACCEPTED":
      return "bg-emerald-600 text-white hover:bg-emerald-600";
    case "REJECTED":
      return "bg-[#D6000D] text-white hover:bg-[#D6000D]";
    case "IN_REVIEW":
      return "bg-[#2B468B] text-white hover:bg-[#2B468B]";
    default:
      return "bg-amber-500 text-white hover:bg-amber-500";
  }
}

export function RekapProtestBox({
  recapToken,
  deadlineIso,
  initialProtests,
}: {
  recapToken: string;
  deadlineIso: string | null;
  initialProtests: RekapProtestItem[];
}) {
  const [protests, setProtests] = useState<RekapProtestItem[]>(initialProtests);
  const [category, setCategory] = useState<string>("SCORE_ERROR");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const deadlineMs = useMemo(() => {
    if (!deadlineIso) return null;
    const ms = new Date(deadlineIso).getTime();
    return Number.isFinite(ms) ? ms : null;
  }, [deadlineIso]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (deadlineMs === null) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadlineMs]);

  const remainingMs =
    deadlineMs !== null ? Math.max(0, deadlineMs - nowMs) : null;
  const isExpired = deadlineMs !== null && nowMs >= deadlineMs;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    if (isExpired) {
      setFeedback({
        type: "error",
        text: "Masa pengajuan protes telah berakhir.",
      });
      return;
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 5) {
      setFeedback({
        type: "error",
        text: "Uraian protes minimal 5 karakter.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("message", trimmedMessage);
      if (file) {
        formData.append("file", file);
      }

      const res = await fetch(
        `/api/rekap/${encodeURIComponent(recapToken)}/protest`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        protest?: RekapProtestItem;
      } | null;

      if (!res.ok || !data?.ok || !data.protest) {
        setFeedback({
          type: "error",
          text: data?.error ?? "Gagal mengirim protes. Silakan coba lagi.",
        });
        return;
      }

      setProtests((prev) => [data.protest!, ...prev]);
      setCategory("SCORE_ERROR");
      setMessage("");
      setFile(null);
      setFileInputKey((k) => k + 1);
      setFeedback({
        type: "success",
        text: "Protes berhasil dikirim dan akan ditinjau oleh panitia.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi gangguan jaringan saat mengirim protes.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="no-print bg-white shadow-xs">
      <CardHeader className="border-b py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
            <MessageSquareWarning className="size-4 text-[#2B468B]" />
            Kotak Protes &amp; Sanggahan Nilai
          </CardTitle>

          {deadlineIso && remainingMs !== null ? (
            isExpired ? (
              <Badge className="gap-1 bg-slate-600 text-white hover:bg-slate-600">
                <Clock className="size-3.5" />
                Ditutup
              </Badge>
            ) : (
              <Badge className="gap-1 bg-amber-500 font-mono text-white tabular-nums hover:bg-amber-500">
                <Clock className="size-3.5" />
                Sisa waktu: {formatCountdown(remainingMs)}
              </Badge>
            )
          ) : null}
        </div>
        {deadlineIso ? (
          <p className="text-xs text-muted-foreground">
            Batas akhir pengajuan: {formatDateTimeId(deadlineIso)}
          </p>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-5 pt-4">
        {isExpired ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
            <AlertCircle className="size-4 shrink-0 text-slate-500" />
            Masa pengajuan protes telah berakhir.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="protest-category">Kategori Protes</Label>
                <select
                  id="protest-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={submitting}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs outline-none transition-colors focus-visible:border-[#2B468B] focus-visible:ring-1 focus-visible:ring-[#2B468B]"
                >
                  {PROTEST_CATEGORIES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="protest-file">
                  Bukti Foto{" "}
                  <span className="font-normal text-muted-foreground">
                    (opsional)
                  </span>
                </Label>
                <Input
                  key={fileInputKey}
                  id="protest-file"
                  type="file"
                  accept="image/*"
                  disabled={submitting}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="cursor-pointer bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="protest-message">Uraian Protes / Sanggahan</Label>
              <Textarea
                id="protest-message"
                placeholder="Jelaskan secara singkat dan jelas bagian nilai atau penalti yang ingin ditinjau ulang..."
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={submitting}
                required
                minLength={5}
              />
            </div>

            {feedback ? (
              <p
                role={feedback.type === "error" ? "alert" : "status"}
                className={
                  feedback.type === "error"
                    ? "flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#D6000D]"
                    : "flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                }
              >
                {feedback.type === "error" ? (
                  <AlertCircle className="size-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="size-3.5 shrink-0" />
                )}
                {feedback.text}
              </p>
            ) : null}

            <Button
              type="submit"
              disabled={submitting}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Send className="size-4" />
              {submitting ? "Mengirim..." : "Kirim Protes Resmi"}
            </Button>
          </form>
        )}

        {/* History of this participant's protests */}
        <div className="space-y-2.5 border-t pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Riwayat Protes Anda ({protests.length})
          </p>

          {protests.length === 0 ? (
            <p className="rounded-lg border border-dashed py-5 text-center text-xs text-muted-foreground">
              Belum ada protes yang diajukan.
            </p>
          ) : (
            <div className="space-y-3">
              {protests.map((item) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-lg border bg-[#F8FAFC] p-3.5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="border-[#2B468B]/30 bg-white text-[11px] font-medium text-[#2B468B]"
                      >
                        {PROTEST_CATEGORY_LABELS[item.category] ??
                          item.category}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDateTimeId(item.createdAt)}
                      </span>
                    </div>
                    <Badge
                      className={`text-[11px] ${getStatusBadgeClass(item.status)}`}
                    >
                      {PROTEST_STATUS_LABELS[item.status] ?? item.status}
                    </Badge>
                  </div>

                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#2B2F36]">
                    {item.message}
                  </p>

                  {item.evidenceUrl ? (
                    <a
                      href={item.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B468B] hover:underline"
                    >
                      <ImageIcon className="size-3.5" />
                      Lihat Bukti Foto
                    </a>
                  ) : null}

                  {item.officialResponse ? (
                    <div className="rounded-md border border-[#2B468B]/20 bg-white p-2.5">
                      <p className="text-[11px] font-semibold text-[#2B468B]">
                        Tanggapan Resmi Panitia
                        {item.resolvedAt
                          ? ` · ${formatDateTimeId(item.resolvedAt)}`
                          : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#2B2F36]">
                        {item.officialResponse}
                      </p>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
