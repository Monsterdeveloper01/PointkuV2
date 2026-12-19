"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Info,
  ShieldCheck,
} from "lucide-react";
import { addEventModulesAction } from "@/app/events/[id]/modules/add/actions";
import { ModuleDetailModal } from "@/components/modules/module-detail-modal";
import { ModuleIcon, type CatalogModule } from "@/components/modules/module-icon";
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
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import { cn } from "@/lib/utils";

export function AddModulesFlow({
  eventId,
  eventTitle,
  modules,
  activeModuleIds,
}: {
  eventId: string;
  eventTitle: string;
  modules: CatalogModule[];
  activeModuleIds: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const activeSet = new Set(activeModuleIds);
  const availableModules = modules.filter(
    (m) => !m.comingSoon && !activeSet.has(m.id)
  );

  const [step, setStep] = useState<"select" | "checkout">("select");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeModalMod, setActiveModalMod] = useState<CatalogModule | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedModules = availableModules.filter((m) =>
    selectedIds.includes(m.id)
  );
  const additionalTotal = calculateCartTotal(selectedModules);

  function toggleSelect(id: string) {
    if (activeSet.has(id)) return;
    const mod = modules.find((m) => m.id === id);
    if (!mod || mod.comingSoon) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function openDetail(mod: CatalogModule) {
    setActiveModalMod(mod);
    setModalOpen(true);
  }

  function handleCheckout() {
    setError(null);
    startTransition(async () => {
      const result = await addEventModulesAction(eventId, selectedIds);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(
        `/events/${eventId}?addon=success&added=${result.addedCount}`
      );
      router.refresh();
    });
  }

  if (step === "checkout") {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5"
          onClick={() => setStep("select")}
          disabled={isPending}
        >
          <ArrowLeft className="size-4" />
          Ubah Pilihan Modul
        </Button>

        <Card className="bg-white shadow-sm">
          <CardHeader>
            <CardTitle>Checkout Add-on (Mode Simulasi)</CardTitle>
            <CardDescription>
              Event: <strong className="text-[#2B2F36]">{eventTitle}</strong>.
              Modul yang sudah aktif tidak dihitung ulang.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2.5">
              {selectedModules.map((mod) => (
                <div
                  key={mod.id}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: mod.color || "#2B468B" }}
                    >
                      <ModuleIcon name={mod.icon} className="size-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#2B2F36]">
                        {mod.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Modul tambahan
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                    {formatRupiah(mod.price)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t pt-4">
              <span className="text-sm font-medium text-muted-foreground">
                Total Biaya Tambahan
              </span>
              <span className="text-xl font-extrabold tabular-nums text-[#2B468B]">
                {formatRupiah(additionalTotal)}
              </span>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              <span>
                Status event, data nilai, peserta, dan{" "}
                <strong>Kode PIN Juri</strong> tidak akan berubah.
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
          </CardContent>

          <CardFooter className="flex justify-end border-t pt-4">
            <Button
              type="button"
              disabled={isPending || selectedIds.length === 0}
              onClick={handleCheckout}
              className="w-full gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <CreditCard className="size-4" />
              {isPending
                ? "Mengaktifkan Modul..."
                : "Bayar & Aktifkan Modul (Simulasi)"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((mod) => {
          const isAlreadyActive = activeSet.has(mod.id);
          const isSelected = selectedIds.includes(mod.id);
          const isDisabled = isAlreadyActive || mod.comingSoon;
          const accentColor = mod.color || "#2B468B";

          return (
            <div
              key={mod.id}
              role={isDisabled ? undefined : "button"}
              tabIndex={isDisabled ? undefined : 0}
              aria-pressed={isDisabled ? undefined : isSelected}
              onClick={() => {
                if (isDisabled) openDetail(mod);
                else toggleSelect(mod.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isDisabled) openDetail(mod);
                  else toggleSelect(mod.id);
                }
              }}
              className={cn(
                "group relative flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                isAlreadyActive
                  ? "border-emerald-500/35 bg-emerald-50/30"
                  : mod.comingSoon
                    ? "border-border/80 opacity-80"
                    : isSelected
                      ? "border-[#2B468B] bg-[#EEF2FA]/45 shadow-md ring-2 ring-[#2B468B]/20"
                      : "border-border hover:border-[#2B468B]/40 hover:shadow-md"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex size-12 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundColor: accentColor }}
                  >
                    <ModuleIcon name={mod.icon} className="size-6" />
                  </div>

                  {isAlreadyActive ? (
                    <Badge className="gap-1 bg-emerald-600 text-[11px] text-white">
                      <CheckCircle2 className="size-3" />
                      Sudah Aktif
                    </Badge>
                  ) : mod.comingSoon ? (
                    <Badge variant="secondary" className="text-[11px]">
                      Segera Hadir
                    </Badge>
                  ) : (
                    <div
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border transition-colors duration-150",
                        isSelected
                          ? "border-[#2B468B] bg-[#2B468B] text-white"
                          : "border-input bg-white text-transparent"
                      )}
                      aria-hidden="true"
                    >
                      <Check className="size-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  <h2 className="text-base font-bold tracking-tight text-[#2B2F36]">
                    {mod.name}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {mod.summary ?? mod.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5">
                <span className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                  {formatRupiah(mod.price)}
                  <span className="text-xs font-normal text-muted-foreground">
                    /event
                  </span>
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDetail(mod);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#2B468B] transition-colors hover:bg-[#EEF2FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Info className="size-3.5" />
                  Selengkapnya
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ModuleDetailModal
        moduleItem={activeModalMod}
        open={modalOpen}
        onOpenChange={setModalOpen}
        isSelected={
          activeModalMod ? selectedIds.includes(activeModalMod.id) : false
        }
        onToggleSelect={
          activeModalMod && !activeSet.has(activeModalMod.id)
            ? toggleSelect
            : undefined
        }
      />

      {/* Sticky Bottom Summary Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3.5 shadow-[0_-4px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="font-semibold text-[#2B2F36]">
              {selectedIds.length} modul baru dipilih
            </span>
            <span className="text-muted-foreground">
              Tambahan biaya:{" "}
              <strong className="text-base font-bold tabular-nums text-[#2B468B]">
                {formatRupiah(additionalTotal)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${eventId}`}>Batal</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedIds.length === 0}
              onClick={() => setStep("checkout")}
              className="gap-1.5 bg-[#2B468B] px-5 text-white hover:bg-[#233A73]"
            >
              Lanjut Checkout Add-on
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
