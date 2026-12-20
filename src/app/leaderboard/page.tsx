import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import {
  LeaderboardEventPicker,
  type PublicLeaderboardEventItem,
} from "@/components/leaderboard-event-picker";
import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/prisma";
import { getLeaderboardPublicState } from "@/modules/leaderboard/visibility";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Leaderboard Lomba",
  description:
    "Pantau peringkat lomba Paskibra/LKBB, skor juri, dan bagan bracket turnamen secara real-time di Live Leaderboard Pointku.",
  alternates: {
    canonical: "/leaderboard",
  },
};

export default async function PublicLeaderboardHubPage() {
  const now = new Date();

  const events = await prisma.event.findMany({
    where: {
      status: "ACTIVE",
      modules: {
        some: {
          module: { slug: "leaderboard" },
        },
      },
    },
    orderBy: [{ eventDate: "desc" }, { createdAt: "desc" }],
    include: {
      user: { select: { organizationName: true } },
      modules: {
        where: { module: { slug: "leaderboard" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: { name: true },
      },
      _count: {
        select: { participants: true },
      },
    },
  });

  const visibleEvents: PublicLeaderboardEventItem[] = [];
  for (const event of events) {
    const lbModule = event.modules[0];
    if (!lbModule) continue;

    const state = getLeaderboardPublicState(lbModule.config, now);
    if (!state.open && state.reason === "CLOSED") {
      continue;
    }

    visibleEvents.push({
      id: event.id,
      title: event.title,
      description: event.description,
      organizationName: event.user?.organizationName ?? null,
      eventDate: event.eventDate ? event.eventDate.toISOString() : null,
      participantCount: event._count.participants,
      categoryNames: event.categories.map((c) => c.name),
      state: state.open ? "OPEN" : "SCHEDULED",
      publishAt: state.reason === "SCHEDULED" ? state.publishAt : null,
    });
  }

  const openCount = visibleEvents.filter((e) => e.state === "OPEN").length;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      {/* Hero section */}
      <section className="relative overflow-hidden border-b bg-[#1F356E] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-[#D6000D]/25 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-6xl space-y-4 px-4 py-12 text-center sm:px-6 sm:py-16">
          <Badge className="gap-1.5 bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
            <span className="size-2 rounded-full bg-[#D6000D]" />
            {openCount} Leaderboard Sedang Live
          </Badge>

          <div className="flex items-center justify-center gap-2.5">
            <Trophy className="size-7 text-white sm:size-8" />
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Live Leaderboard
            </h1>
          </div>

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
            Pilih lomba yang sedang Anda ikuti atau tonton untuk melihat
            peringkat sementara dan rincian skor juri secara transparan per
            jenjang.
          </p>
        </div>
      </section>

      {/* Picker grid */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <LeaderboardEventPicker events={visibleEvents} />
      </section>
    </main>
  );
}
