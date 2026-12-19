"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Search,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface JudgeCategorySummary {
  id: string;
  name: string;
  hasRubric: boolean;
}

export interface JudgePickerParticipant {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  categoryName: string;
  score: number | null;
}

type StatusFilter = "ALL" | "UNSCORED" | "SCORED";

export function JudgeParticipantPicker({
  eventTitle,
  judgeName,
  rubricEnabled,
  allowedCategories,
  participants,
}: {
  eventTitle: string;
  judgeName: string;
  rubricEnabled: boolean;
  allowedCategories: JudgeCategorySummary[];
  participants: JudgePickerParticipant[];
}) {
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    allowedCategories[0]?.id ?? ""
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const totalScored = participants.filter((p) => p.score !== null).length;
  const progressPct =
    participants.length > 0
      ? Math.round((totalScored / participants.length) * 100)
      : 0;

  const activeCategory = allowedCategories.find((c) => c.id === activeCategoryId);

  const categoryParticipants = useMemo(
    () =>
      activeCategoryId
        ? participants.filter((p) => p.categoryId === activeCategoryId)
        : participants,
    [participants, activeCategoryId]
  );

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categoryParticipants.filter((p) => {
      if (statusFilter === "UNSCORED" && p.score !== null) return false;
      if (statusFilter === "SCORED" && p.score === null) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)
      );
    });
  }, [categoryParticipants, statusFilter, searchQuery]);

  const catScoredCount = categoryParticipants.filter(
    (p) => p.score !== null
  ).length;
  const catUnscoredCount = categoryParticipants.length - catScoredCount;

  return (
    <div className="space-y-6">
      {/* Progress Banner */}
      <Card className="border-border/80 bg-white">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#2B468B]">
                Langkah 2 dari 3 &middot; Pilih Peserta
              </p>
              <CardTitle className="text-xl text-[#2B2F36]">
                {eventTitle}
              </CardTitle>
              <CardDescription>
                Juri:{" "}
                <strong className="font-semibold text-foreground">
                  {judgeName}
                </strong>{" "}
                &middot; Pilih peserta di bawah untuk membuka form penilaian.
              </CardDescription>
            </div>

            <div className="shrink-0 rounded-xl border bg-[#F8FAFC] px-4 py-2.5 text-left sm:text-right">
              <p className="text-[11px] font-medium text-muted-foreground">
                Progres Penilaian
              </p>
              <p className="text-xl font-bold tabular-nums text-[#2B468B]">
                {totalScored}/{participants.length}
                <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                  ({progressPct}%)
                </span>
              </p>
            </div>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#2B468B] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardHeader>

        {allowedCategories.length > 0 ? (
          <CardContent className="flex flex-wrap gap-2 border-t pt-4">
            {allowedCategories.map((cat) => {
              const list = participants.filter((p) => p.categoryId === cat.id);
              const done = list.filter((p) => p.score !== null).length;
              const isActive = cat.id === activeCategoryId;
              return (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={isActive ? "default" : "outline"}
                  className={
                    isActive
                      ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                      : "gap-1.5"
                  }
                  onClick={() => setActiveCategoryId(cat.id)}
                >
                  {cat.name}
                  <Badge
                    variant={isActive ? "secondary" : "outline"}
                    className="text-[10px] tabular-nums"
                  >
                    {done}/{list.length}
                  </Badge>
                </Button>
              );
            })}
          </CardContent>
        ) : null}
      </Card>

      {!rubricEnabled ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Modul Rubrik &amp; Bobot belum aktif pada event ini. Silakan hubungi
            panitia.
          </CardContent>
        </Card>
      ) : allowedCategories.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Belum ada jenjang/divisi yang ditugaskan kepada Anda. Silakan
            hubungi panitia.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="space-y-4 pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Users className="size-4 text-[#2B468B]" />
                <CardTitle className="text-base">
                  Daftar Peserta — {activeCategory?.name}
                </CardTitle>
                <Badge variant="outline" className="text-[10px] tabular-nums">
                  {filteredParticipants.length} peserta
                </Badge>
              </div>

              {activeCategory && !activeCategory.hasRubric ? (
                <Badge
                  variant="outline"
                  className="self-start border-amber-200 bg-amber-50 text-[10px] text-amber-700 sm:self-auto"
                >
                  Rubrik jenjang ini belum diatur panitia
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari kode atau nama peserta..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={statusFilter === "ALL" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setStatusFilter("ALL")}
                >
                  Semua ({categoryParticipants.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={statusFilter === "UNSCORED" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setStatusFilter("UNSCORED")}
                >
                  Belum Dinilai ({catUnscoredCount})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={statusFilter === "SCORED" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setStatusFilter("SCORED")}
                >
                  Sudah Dinilai ({catScoredCount})
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {categoryParticipants.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
                Belum ada peserta terdaftar pada jenjang{" "}
                <strong>{activeCategory?.name}</strong>.
              </div>
            ) : filteredParticipants.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
                Tidak ada peserta yang cocok dengan filter atau pencarian.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredParticipants.map((participant) => {
                  const isScored = participant.score !== null;
                  return (
                    <Link
                      key={participant.id}
                      href={`/juri/nilai/${participant.id}`}
                      className={
                        isScored
                          ? "group flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 transition-all hover:border-emerald-400 hover:bg-emerald-50/70 hover:shadow-xs"
                          : "group flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 transition-all hover:border-[#2B468B]/50 hover:bg-[#F8FAFC] hover:shadow-xs"
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="font-mono text-[11px] font-semibold"
                        >
                          {participant.code}
                        </Badge>
                        {isScored ? (
                          <Badge className="gap-1 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600 tabular-nums">
                            <CheckCircle2 className="size-3" />
                            {participant.score?.toFixed(2)}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 border-amber-200 bg-amber-50 text-[10px] text-amber-700"
                          >
                            <Clock className="size-3" />
                            Belum dinilai
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-[#2B2F36] group-hover:text-[#2B468B]">
                            {participant.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {isScored
                              ? "Ketuk untuk ubah nilai"
                              : "Ketuk untuk mulai menilai"}
                          </p>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#2B468B]" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
