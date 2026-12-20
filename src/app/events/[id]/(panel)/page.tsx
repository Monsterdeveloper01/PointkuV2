import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderTree,
  GitFork,
  KeyRound,
  Plus,
  Settings2,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { ActivateEventButton } from "@/components/activate-event-button";
import { CopyPinButton } from "@/components/copy-pin-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { formatRupiah } from "@/core/cart";
import { getEventStatusLabel, type EventStatus } from "@/core/events";
import { prisma } from "@/lib/prisma";
import { getLeaderboardPublicState } from "@/modules/leaderboard/visibility";
import {
  countCategoryItems,
  parseEventRubricConfig,
} from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

const STATUS_BADGE_VARIANT: Record<
  EventStatus,
  "default" | "secondary" | "outline"
> = {
  ACTIVE: "default",
  DRAFT: "secondary",
  ARCHIVED: "outline",
};

export default async function EventOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ addon?: string; added?: string }>;
}) {
  const { id } = await params;
  const { addon, added } = await searchParams;
  const user = await requireUser(`/events/${id}`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        include: { module: true },
        orderBy: { module: { price: "asc" } },
      },
      _count: {
        select: {
          categories: true,
          participants: true,
          judges: true,
          scores: true,
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rubricModule = event.modules.find((m) => m.module.slug === "rubric");
  const leaderboardModule = event.modules.find(
    (m) => m.module.slug === "leaderboard"
  );
  const bracketModule = event.modules.find((m) => m.module.slug === "bracket");
  const rubricConfig = rubricModule
    ? parseEventRubricConfig(rubricModule.config)
    : null;
  const configuredCategories = rubricConfig
    ? Object.values(rubricConfig.byCategory).filter(
        (c) => countCategoryItems(c) > 0
      ).length
    : 0;
  const leaderboardState = leaderboardModule
    ? getLeaderboardPublicState(leaderboardModule.config)
    : null;

  const formattedDate = event.eventDate
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
        event.eventDate
      )
    : null;

  const quickStats = [
    {
      label: "Jenjang / Divisi",
      value: event._count.categories,
      href: `/events/${event.id}/categories`,
      icon: FolderTree,
      hint: "Kelola divisi lomba",
    },
    {
      label: "Peserta",
      value: event._count.participants,
      href: `/events/${event.id}/participants`,
      icon: Users,
      hint: "Tambah & filter peserta",
    },
    {
      label: "Master Juri",
      value: event._count.judges,
      href: `/events/${event.id}/judges`,
      icon: UserCheck,
      hint: "Atur daftar & akses juri",
    },
    {
      label: "Nilai Masuk",
      value: event._count.scores,
      href: leaderboardModule ? `/events/${event.id}/leaderboard` : undefined,
      icon: Trophy,
      hint: leaderboardModule ? "Lihat peringkat live" : "Rekap skor juri",
    },
  ];

  return (
    <div className="space-y-6">
      {addon === "success" ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>
            <strong>Berhasil!</strong> {added ? `${added} modul tambahan` : "Modul tambahan"}{" "}
            sekarang langsung aktif tanpa mengganggu nilai atau PIN juri.
          </span>
        </div>
      ) : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36] sm:text-3xl">
              {event.title}
            </h1>
            <Badge variant={STATUS_BADGE_VARIANT[event.status]}>
              {getEventStatusLabel(event.status)}
            </Badge>
          </div>
          {event.description ? (
            <p className="max-w-2xl text-sm text-muted-foreground">
              {event.description}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {formattedDate ? (
              <span className="flex items-center gap-1">
                <Calendar className="size-3.5" />
                {formattedDate}
              </span>
            ) : null}
            <span>Total paket: {formatRupiah(event.totalPrice)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            size="sm"
            variant="outline"
            className="gap-1.5 bg-white"
          >
            <Link href={`/events/${event.id}/reports`}>
              <FileText className="size-4 text-[#2B468B]" />
              Berita Acara &amp; Export
            </Link>
          </Button>
          {event.status === "DRAFT" ? (
            event.paymentStatus === "APPROVED" ? (
              <ActivateEventButton eventId={event.id} />
            ) : (
              <Button
                asChild
                size="sm"
                className={
                  event.paymentStatus === "PENDING"
                    ? "bg-amber-600 text-white hover:bg-amber-700"
                    : "bg-[#D6000D] text-white hover:bg-[#B5000B]"
                }
              >
                <Link href={`/events/${event.id}/payment`}>
                  {event.paymentStatus === "PENDING"
                    ? "Menunggu Verifikasi Admin"
                    : event.paymentStatus === "REJECTED"
                      ? "Upload Ulang Bukti Bayar"
                      : "Bayar & Upload Bukti"}
                </Link>
              </Button>
            )
          ) : null}
        </div>
      </div>

      {/* Quick Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickStats.map((stat) => {
          const Icon = stat.icon;
          const cardInner = (
            <Card className="h-full bg-white transition-colors hover:border-[#2B468B]/40">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="text-xs font-medium">
                  {stat.label}
                </CardDescription>
                <Icon className="size-4 text-[#2B468B]" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-extrabold tabular-nums text-[#2B2F36]">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {stat.hint}
                </p>
              </CardContent>
            </Card>
          );

          return stat.href ? (
            <Link key={stat.label} href={stat.href} className="block">
              {cardInner}
            </Link>
          ) : (
            <div key={stat.label}>{cardInner}</div>
          );
        })}
      </div>

      {/* Kode PIN Juri */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-[#D6000D]" />
              <CardTitle className="text-base">Kode PIN Juri</CardTitle>
            </div>
            <Badge variant={event.status === "ACTIVE" ? "default" : "secondary"}>
              {event.status === "ACTIVE"
                ? "Siap digunakan juri"
                : "Aktifkan event dulu"}
            </Badge>
          </div>
          <CardDescription>
            Bagikan PIN ini kepada juri yang sudah terdaftar di menu{" "}
            <Link
              href={`/events/${event.id}/judges`}
              className="font-medium text-[#2B468B] underline"
            >
              Master Juri
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="rounded-lg border bg-[#F8FAFC] px-4 py-2 font-mono text-2xl font-bold tracking-[0.2em] text-[#2B2F36]">
            {event.judgePin}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyPinButton pin={event.judgePin} />
            <Button asChild variant="secondary" size="sm">
              <Link href="/juri" target="_blank" rel="noreferrer">
                Buka Portal Juri
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Shortcut Modul Aktif */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-[#2B2F36]">
            Modul Aktif ({event.modules.length})
          </h2>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="gap-1.5 border-[#2B468B]/40 bg-white text-[#2B468B] hover:bg-[#EEF2FA]"
          >
            <Link href={`/events/${event.id}/modules/add`}>
              <Plus className="size-4" />
              Tambah Modul
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rubricModule ? (
          <Card className="flex flex-col justify-between bg-white">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#EEF2FA] text-[#2B468B]">
                  <ClipboardCheck className="size-4" />
                </div>
                <Badge variant="outline">
                  {configuredCategories}/{event._count.categories} jenjang diatur
                </Badge>
              </div>
              <CardTitle className="text-base">Modul Inti Penjurian</CardTitle>
              <CardDescription>
                Susun Kriteria Utama dan Sub-Kriteria per jenjang dengan tipe
                Range atau Tiered.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Button asChild size="sm" className="w-full gap-1.5">
                <Link href={`/events/${event.id}/rubric`}>
                  Atur Modul Inti Penjurian
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {leaderboardModule && leaderboardState ? (
          <Card className="flex flex-col justify-between bg-white">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#D6000D]">
                  <Trophy className="size-4" />
                </div>
                {leaderboardState.open ? (
                  <Badge className="bg-[#D6000D] text-white">Publik Live</Badge>
                ) : leaderboardState.reason === "SCHEDULED" ? (
                  <Badge className="bg-amber-600 text-white">Terjadwal</Badge>
                ) : (
                  <Badge variant="secondary">Disembunyikan</Badge>
                )}
              </div>
              <CardTitle className="text-base">Live Leaderboard</CardTitle>
              <CardDescription>
                Atur jadwal buka otomatis atau matikan akses publik kapan saja.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 pt-0">
              <Button asChild variant="outline" size="sm" className="flex-1 gap-1.5">
                <Link href={`/events/${event.id}/leaderboard-settings`}>
                  <Settings2 className="size-3.5" />
                  Atur Akses
                </Link>
              </Button>
              <Button asChild size="sm" className="flex-1 gap-1.5">
                <Link
                  href={`/events/${event.id}/leaderboard`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Lihat Publik
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}
        {bracketModule ? (
          <Card className="flex flex-col justify-between bg-white">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <GitFork className="size-4" />
                </div>
                <Badge variant="outline">Aktif</Badge>
              </div>
              <CardTitle className="text-base">
                Bagan &amp; Bracket Turnamen
              </CardTitle>
              <CardDescription>
                Generate bagan sistem gugur per jenjang dengan BYE otomatis.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Button asChild size="sm" className="w-full gap-1.5">
                <Link href={`/events/${event.id}/bracket`}>
                  Kelola Bagan
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}
        </div>
      </div>
    </div>
  );
}
