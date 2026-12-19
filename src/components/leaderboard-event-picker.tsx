"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface PublicLeaderboardEventItem {
  id: string;
  title: string;
  description: string | null;
  organizationName: string | null;
  eventDate: string | null;
  participantCount: number;
  categoryNames: string[];
  state: "OPEN" | "SCHEDULED";
  publishAt: string | null;
}

export function LeaderboardEventPicker({
  events,
}: {
  events: PublicLeaderboardEventItem[];
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = normalizedQuery
    ? events.filter(
        (ev) =>
          ev.title.toLowerCase().includes(normalizedQuery) ||
          (ev.organizationName ?? "").toLowerCase().includes(normalizedQuery) ||
          ev.categoryNames.some((c) => c.toLowerCase().includes(normalizedQuery))
      )
    : events;

  return (
    <div className="space-y-6">
      {/* Search bar */}
      <div className="relative mx-auto max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cari nama lomba, sekolah/organisasi, atau jenjang..."
          className="h-12 rounded-xl bg-white pl-10 text-sm shadow-sm"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white px-6 py-14 text-center">
          <Trophy className="mx-auto size-10 text-muted-foreground/50" />
          <p className="mt-3 text-base font-semibold text-[#2B2F36]">
            {events.length === 0
              ? "Belum ada Live Leaderboard yang dibuka"
              : "Lomba tidak ditemukan"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {events.length === 0
              ? "Panitia akan membuka papan peringkat sesuai jadwal pengumuman."
              : "Coba gunakan kata kunci nama lomba atau jenjang lain."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ev) => {
            const isOpen = ev.state === "OPEN";
            const formattedEventDate = ev.eventDate
              ? new Intl.DateTimeFormat("id-ID", {
                  dateStyle: "long",
                }).format(new Date(ev.eventDate))
              : null;
            const formattedPublishAt = ev.publishAt
              ? new Intl.DateTimeFormat("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(ev.publishAt))
              : null;

            return (
              <div
                key={ev.id}
                className="group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-[border-color,box-shadow,transform] duration-200 hover:border-[#2B468B]/40 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    {isOpen ? (
                      <Badge className="gap-1.5 bg-[#D6000D] text-[11px] text-white">
                        <span className="size-1.5 rounded-full bg-white" />
                        LIVE
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-amber-500/40 bg-amber-50 text-[11px] text-amber-800"
                      >
                        <Clock className="size-3" />
                        Terjadwal
                      </Badge>
                    )}

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Users className="size-3.5" />
                      {ev.participantCount} peserta
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-[#2B2F36] group-hover:text-[#2B468B]">
                      {ev.title}
                    </h2>
                    {ev.organizationName ? (
                      <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                        {ev.organizationName}
                      </p>
                    ) : null}
                  </div>

                  {formattedEventDate ? (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="size-3.5 text-[#2B468B]" />
                      {formattedEventDate}
                    </p>
                  ) : null}

                  {ev.categoryNames.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ev.categoryNames.map((cat) => (
                        <Badge
                          key={cat}
                          variant="secondary"
                          className="text-[11px]"
                        >
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 border-t pt-4">
                  {isOpen ? (
                    <Button
                      asChild
                      className="w-full gap-2 bg-[#2B468B] text-white transition-transform duration-150 hover:bg-[#233A73] active:scale-[0.98]"
                    >
                      <Link href={`/events/${ev.id}/leaderboard`}>
                        Lihat Peringkat
                        <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  ) : (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
                      Dibuka otomatis: {formattedPublishAt}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
