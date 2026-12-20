"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Save } from "lucide-react";
import { createEventAction } from "@/app/events/actions";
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
import { Textarea } from "@/components/ui/textarea";
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import {
  ALLOWED_RETENTION_MONTHS,
  DEFAULT_RETENTION_MONTHS,
  computeDataPurgeAt,
  formatRetentionDate,
  type RetentionMonths,
} from "@/core/events/retention";

export interface SelectableModule {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
}

export function CreateEventFlow({
  modules,
  initialSelectedIds,
}: {
  modules: SelectableModule[];
  initialSelectedIds?: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventEndDate, setEventEndDate] = useState("");
  const [retentionMonths, setRetentionMonths] = useState<RetentionMonths>(
    DEFAULT_RETENTION_MONTHS
  );
  const requiredIds = modules
    .filter((m) => m.slug === "rubric")
    .map((m) => m.id);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const validInitial = (initialSelectedIds ?? []).filter((id) =>
      modules.some((m) => m.id === id)
    );
    const base =
      validInitial.length > 0 ? validInitial : modules.map((m) => m.id);
    return Array.from(new Set([...requiredIds, ...base]));
  });
  const [error, setError] = useState<string | null>(null);

  const selectedModules = modules.filter((m) => selectedIds.includes(m.id));
  const totalPrice = calculateCartTotal(selectedModules);

  function toggleModule(id: string) {
    if (requiredIds.includes(id)) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSubmit(mode: "draft" | "checkout") {
    setError(null);
    startTransition(async () => {
      const result = await createEventAction({
        title,
        description,
        eventDate,
        eventEndDate: eventEndDate || eventDate,
        retentionMonths,
        moduleIds: selectedIds,
        mode,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (mode === "checkout") {
        router.push(`/events/${result.eventId}/payment`);
      } else {
        router.push(`/events/${result.eventId}`);
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Detail Event</CardTitle>
            <CardDescription>
              Informasi dasar lomba. Kode PIN juri akan dibuat otomatis setelah
              event disimpan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="event-title">Judul Event</Label>
              <Input
                id="event-title"
                placeholder="Contoh: Lomba Karya Tulis Ilmiah 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="event-date">Tanggal Mulai Event</Label>
                <Input
                  id="event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setEventDate(nextStart);
                    if (!eventEndDate || eventEndDate < nextStart) {
                      setEventEndDate(nextStart);
                    }
                  }}
                  disabled={isPending}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="event-end-date">Tanggal Selesai Event</Label>
                <Input
                  id="event-end-date"
                  type="date"
                  min={eventDate || undefined}
                  value={eventEndDate}
                  onChange={(e) => setEventEndDate(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <Label
                  htmlFor="event-retention"
                  className="text-sm font-semibold text-[#2B2F36]"
                >
                  Masa Simpan Data (Auto-Cleanup)
                </Label>
                <select
                  id="event-retention"
                  value={retentionMonths}
                  onChange={(e) =>
                    setRetentionMonths(
                      Number(e.target.value) as RetentionMonths
                    )
                  }
                  disabled={isPending}
                  className="flex h-9 rounded-md border border-input bg-white px-3 text-sm font-medium shadow-xs outline-none"
                >
                  {ALLOWED_RETENTION_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m} bulan setelah selesai
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs leading-relaxed text-amber-900/90">
                Untuk menjaga keamanan &amp; privasi, seluruh data operasional
                (nilai, peserta, juri, link rekap, dan file e-sertifikat) tidak
                disimpan selamanya dan akan{" "}
                <strong>
                  dihapus otomatis pada{" "}
                  {formatRetentionDate(
                    computeDataPurgeAt(
                      eventEndDate || eventDate
                        ? new Date(eventEndDate || eventDate)
                        : null,
                      retentionMonths
                    )
                  )}
                </strong>
                . Ringkasan super ringan (nama pemenang &amp; jumlah peserta)
                tetap disimpan sebagai arsip.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="event-description">Deskripsi (opsional)</Label>
              <Textarea
                id="event-description"
                rows={3}
                placeholder="Catatan singkat tentang lomba atau kategori peserta"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isPending}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pilih Modul (À la carte)</CardTitle>
            <CardDescription>
              Aktifkan hanya modul yang dibutuhkan untuk event ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {modules.map((mod) => {
              const isRequired = mod.slug === "rubric";
              const checked = isRequired || selectedIds.includes(mod.id);
              return (
                <label
                  key={mod.id}
                  htmlFor={`module-${mod.id}`}
                  className={
                    isRequired
                      ? "flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/[0.03] p-4"
                      : "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/40"
                  }
                >
                  <Checkbox
                    id={`module-${mod.id}`}
                    checked={checked}
                    onCheckedChange={() => toggleModule(mod.id)}
                    disabled={isPending || isRequired}
                    className="mt-0.5"
                  />
                  <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{mod.name}</span>
                        {isRequired ? (
                          <Badge className="bg-primary text-[10px] text-primary-foreground">
                            Wajib
                          </Badge>
                        ) : null}
                        <Badge variant="outline" className="text-[10px]">
                          {mod.slug}
                        </Badge>
                      </div>
                      {mod.description ? (
                        <p className="text-sm text-muted-foreground">
                          {mod.description}
                        </p>
                      ) : null}
                    </div>
                    <span className="shrink-0 font-semibold">
                      {formatRupiah(mod.price)}
                    </span>
                  </div>
                </label>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-1">
        <Card className="sticky top-20">
          <CardHeader>
            <CardTitle>Ringkasan Pembayaran</CardTitle>
            <CardDescription>
              Model pay-per-event. Lanjutkan ke halaman pembayaran untuk upload
              bukti transfer &amp; verifikasi admin.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
              {selectedModules.length === 0 ? (
                <p className="text-muted-foreground">Belum ada modul dipilih.</p>
              ) : (
                selectedModules.map((mod) => (
                  <div
                    key={mod.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-muted-foreground">{mod.name}</span>
                    <span className="font-medium">{formatRupiah(mod.price)}</span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t pt-3">
              <span className="font-medium">Total</span>
              <span className="text-lg font-bold">
                {formatRupiah(totalPrice)}
              </span>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}

            <div className="space-y-2">
              <Button
                className="w-full gap-2"
                onClick={() => handleSubmit("checkout")}
                disabled={isPending || selectedIds.length === 0}
              >
                <CreditCard className="size-4" />
                {isPending ? "Memproses..." : "Lanjut ke Pembayaran"}
              </Button>
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={() => handleSubmit("draft")}
                disabled={isPending || selectedIds.length === 0}
              >
                <Save className="size-4" />
                Simpan sebagai Draf
              </Button>
            </div>

            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
              Setelah checkout, Anda akan diarahkan ke halaman transfer Bank
              Jago &amp; upload bukti pembayaran. Event aktif setelah disetujui
              admin.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
