import Link from "next/link";
import { ArrowRight, Calendar, Layers, Plus } from "lucide-react";
import { EventResetDialog } from "@/components/event-reset-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isDemoUserEmail } from "@/core/auth/demo";
import { requireUser } from "@/core/auth/session";
import { formatRupiah } from "@/core/cart";
import { getEventStatusLabel, type EventStatus } from "@/core/events";
import { isEventResetEnabled } from "@/core/events/feature-flags";
import {
  formatRetentionDate,
  getDaysUntilPurge,
  type ArchivedEventSummary,
} from "@/core/events/retention";
import { getPaymentStatusLabel } from "@/core/payments/config";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STATUS_BADGE_VARIANT: Record<
  EventStatus,
  "default" | "secondary" | "outline"
> = {
  ACTIVE: "default",
  DRAFT: "secondary",
  ARCHIVED: "outline",
};

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const isDemoUser = isDemoUserEmail(user.email);
  const eventResetEnabled = isEventResetEnabled();

  const events = await prisma.event.findMany({
    where: {
      OR: [{ userId: user.id }, { userId: null }],
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          categories: true,
          participants: true,
          judges: true,
          modules: true,
        },
      },
    },
  });

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA]">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Dashboard Panitia
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Halo, {user.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {user.organizationName
                ? `${user.organizationName} · `
                : ""}
              Kelola semua event penilaian Anda di satu tempat.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isDemoUser ? (
              <Button
                asChild
                size="sm"
                className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <a href="/demo/exit?to=/register">
                  Buat Event Asli (Daftar Akun)
                  <ArrowRight className="size-4" />
                </a>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <Link href="/onboarding/modules">
                    <Layers className="size-4" />
                    Pilih Modul
                  </Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Link href="/events/new">
                    <Plus className="size-4" />
                    Buat Event Baru
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>

        {events.length === 0 ? (
          <Card className="border-dashed bg-white">
            <CardHeader className="text-center">
              <CardTitle>Belum ada event</CardTitle>
              <CardDescription>
                Pilih modul yang dibutuhkan, lalu buat event pertama Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center pb-8">
              <Button asChild className="gap-2 bg-primary hover:bg-primary/90">
                <Link href="/onboarding/modules">
                  Pilih Modul &amp; Buat Event
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const unlocked = isEventPaymentUnlocked(event);
              const isPurged = Boolean(event.dataPurgedAt);
              const daysLeft = !isPurged
                ? getDaysUntilPurge(event.dataPurgeAt)
                : null;
              const isExpiringSoon = daysLeft !== null && daysLeft <= 14;
              const archived = isPurged
                ? (event.archivedSummary as ArchivedEventSummary | null)
                : null;

              return (
                <Card
                  key={event.id}
                  className="flex flex-col justify-between bg-white transition-shadow duration-200 hover:shadow-md"
                >
                  <CardHeader className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="min-w-0 flex-1 text-base leading-snug">
                        {event.title}
                      </CardTitle>
                      <div className="flex shrink-0 items-center gap-1">
                        {unlocked ? (
                          <Badge variant={STATUS_BADGE_VARIANT[event.status]}>
                            {getEventStatusLabel(event.status)}
                          </Badge>
                        ) : (
                          <Badge
                            variant={
                              event.paymentStatus === "REJECTED"
                                ? "destructive"
                                : "secondary"
                            }
                            className={
                              event.paymentStatus === "PENDING"
                                ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                                : undefined
                            }
                          >
                            {getPaymentStatusLabel(event.paymentStatus)}
                          </Badge>
                        )}
                        {eventResetEnabled ? (
                          <EventResetDialog
                            eventId={event.id}
                            eventTitle={event.title}
                          />
                        ) : null}
                      </div>
                    </div>
                    <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {event.eventDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3" />
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                          }).format(event.eventDate)}
                        </span>
                      ) : null}
                      <span>
                        {unlocked
                          ? `PIN: ${event.judgePin}`
                          : "PIN aktif setelah pembayaran disetujui"}
                      </span>
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2.5 text-xs">
                    {isPurged ? (
                      <div className="space-y-2 rounded-lg border bg-[#F8F9FA] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#2B2F36]">
                            Arsip Ringkas
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            Dibersihkan {formatRetentionDate(event.dataPurgedAt)}
                          </span>
                        </div>
                        {archived && archived.categories.length > 0 ? (
                          <div className="space-y-1.5 text-[11px] text-muted-foreground">
                            <p>
                              {archived.totalParticipants} peserta ·{" "}
                              {archived.totalJudges} juri
                            </p>
                            {archived.categories.slice(0, 2).map((cat) => (
                              <p key={cat.name} className="truncate">
                                <strong className="text-[#2B2F36]">
                                  {cat.name}:
                                </strong>{" "}
                                {cat.winners
                                  .slice(0, 2)
                                  .map((w) => `${w.title} ${w.participantName}`)
                                  .join(", ") || "—"}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">
                            Data operasional telah dibersihkan otomatis sesuai
                            masa simpan.
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-[#F8F9FA] p-2">
                            <p className="font-bold text-foreground">
                              {event._count.categories}
                            </p>
                            <p className="text-muted-foreground">Jenjang</p>
                          </div>
                          <div className="rounded-lg bg-[#F8F9FA] p-2">
                            <p className="font-bold text-foreground">
                              {event._count.participants}
                            </p>
                            <p className="text-muted-foreground">Peserta</p>
                          </div>
                          <div className="rounded-lg bg-[#F8F9FA] p-2">
                            <p className="font-bold text-foreground">
                              {event._count.judges}
                            </p>
                            <p className="text-muted-foreground">Juri</p>
                          </div>
                        </div>

                        {event.dataPurgeAt ? (
                          <p
                            className={
                              isExpiringSoon
                                ? "rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800"
                                : "text-[11px] text-muted-foreground"
                            }
                          >
                            {isExpiringSoon
                              ? `H-${Math.max(0, daysLeft)}! Data dihapus otomatis ${formatRetentionDate(event.dataPurgeAt)} — segera unduh Berita Acara & E-Sertifikat.`
                              : `Auto-cleanup: ${formatRetentionDate(event.dataPurgeAt)}`}
                          </p>
                        ) : null}
                      </>
                    )}
                  </CardContent>

                  <CardFooter className="flex items-center justify-between border-t pt-3">
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                      {formatRupiah(event.totalPrice)}
                    </span>
                    {unlocked ? (
                      <Button asChild variant="outline" size="sm" className="gap-1">
                        <Link href={`/events/${event.id}`}>
                          Kelola
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        asChild
                        size="sm"
                        className={
                          event.paymentStatus === "PENDING"
                            ? "gap-1 bg-amber-600 text-white hover:bg-amber-700"
                            : "gap-1 bg-[#D6000D] text-white hover:bg-[#B5000B]"
                        }
                      >
                        <Link href={`/events/${event.id}/payment`}>
                          {event.paymentStatus === "PENDING"
                            ? "Cek Status"
                            : event.paymentStatus === "REJECTED"
                              ? "Upload Ulang"
                              : "Bayar Sekarang"}
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
