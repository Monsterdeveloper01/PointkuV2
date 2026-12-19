"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Info, Layers } from "lucide-react";
import { registerAction } from "@/app/(auth)/actions";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import { cn } from "@/lib/utils";

export function RegisterWizard({ modules }: { modules: CatalogModule[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const requiredId = modules.find((m) => m.slug === "rubric")?.id ?? null;

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    modules.filter((m) => !m.comingSoon).map((m) => m.id)
  );
  const [activeModule, setActiveModule] = useState<CatalogModule | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedModules = modules.filter((m) => selectedIds.includes(m.id));
  const totalPrice = calculateCartTotal(selectedModules);

  function toggleSelect(id: string) {
    const target = modules.find((m) => m.id === id);
    if (!target || target.comingSoon || target.slug === "rubric") return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function openDetail(mod: CatalogModule) {
    setActiveModule(mod);
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await registerAction({
        name,
        email,
        password,
        organizationName,
        selectedModuleIds: selectedIds,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.push(result.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className={step === 1 ? "pb-28" : "pb-10"}>
      {/* Progress Indicator ala Odoo */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2B468B]">
            Pendaftaran Akun Panitia
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#2B2F36] sm:text-3xl">
            {step === 1
              ? "Pilih Modul yang Anda Butuhkan"
              : "Lengkapi Akun Panitia Anda"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {step === 1
              ? "Klik kartu untuk memilih modul. Tekan Selengkapnya untuk detail & contoh penggunaan."
              : "Modul pilihan Anda akan langsung terbawa saat membuat event pertama."}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start text-xs font-semibold sm:self-center">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors",
              step === 1
                ? "border-[#2B468B] bg-[#2B468B] text-white"
                : "border-[#2B468B]/30 bg-[#EEF2FA] text-[#1E336B]"
            )}
          >
            <span className="flex size-4 items-center justify-center rounded-full bg-white/20 text-[10px]">
              1
            </span>
            Pilih Modul
          </button>
          <span className="h-px w-4 bg-border" aria-hidden="true" />
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors",
              step === 2
                ? "border-[#2B468B] bg-[#2B468B] text-white"
                : "border-border bg-white text-muted-foreground"
            )}
          >
            <span className="flex size-4 items-center justify-center rounded-full bg-black/10 text-[10px]">
              2
            </span>
            Buat Akun
          </div>
        </div>
      </div>

      {step === 1 ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((mod) => {
              const isRequired = mod.slug === "rubric";
              const isSelected = isRequired || selectedIds.includes(mod.id);
              const accentColor = mod.color || "#2B468B";

              return (
                <div
                  key={mod.id}
                  role={mod.comingSoon || isRequired ? undefined : "button"}
                  tabIndex={mod.comingSoon || isRequired ? undefined : 0}
                  aria-pressed={
                    mod.comingSoon || isRequired ? undefined : isSelected
                  }
                  onClick={() => {
                    if (mod.comingSoon || isRequired) openDetail(mod);
                    else toggleSelect(mod.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (mod.comingSoon || isRequired) openDetail(mod);
                      else toggleSelect(mod.id);
                    }
                  }}
                  className={cn(
                    "group relative flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                    mod.comingSoon
                      ? "border-border/80 opacity-85 hover:shadow-sm"
                      : isSelected
                        ? "border-[#2B468B] bg-[#EEF2FA]/45 shadow-md ring-2 ring-[#2B468B]/20"
                        : "border-border hover:border-[#2B468B]/40 hover:shadow-md"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="flex size-12 items-center justify-center rounded-xl text-white shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5"
                        style={{ backgroundColor: accentColor }}
                      >
                        <ModuleIcon name={mod.icon} className="size-6" />
                      </div>

                      {mod.comingSoon ? (
                        <Badge variant="secondary" className="text-[11px]">
                          Segera Hadir
                        </Badge>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {isRequired ? (
                            <Badge className="bg-[#2B468B] text-[10px] text-white">
                              Wajib
                            </Badge>
                          ) : null}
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

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Sudah punya akun panitia?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#2B468B] hover:underline"
            >
              Masuk di sini
            </Link>
          </p>

          {/* Sticky Bottom Bar */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3.5 shadow-[0_-4px_24px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold text-[#2B2F36]">
                  {selectedIds.length} modul dipilih
                </span>
                <span className="text-muted-foreground">
                  Estimasi:{" "}
                  <strong className="text-base font-bold tabular-nums text-[#2B468B]">
                    {formatRupiah(totalPrice)}
                  </strong>{" "}
                  / event
                </span>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={() => setStep(2)}
                className="gap-1.5 bg-[#2B468B] px-5 text-white transition-transform duration-150 hover:bg-[#233A73] active:scale-[0.97]"
              >
                Lanjutkan Daftar Akun
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card className="border-border/80 bg-white shadow-sm">
              <CardHeader className="space-y-1.5">
                <CardTitle className="text-xl font-bold">
                  Informasi Akun Panitia
                </CardTitle>
                <CardDescription>
                  Gratis untuk membuat akun. Anda hanya membayar saat
                  mengaktifkan event.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  id="register-wizard-form"
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-name">Nama Lengkap</Label>
                      <Input
                        id="wiz-name"
                        autoComplete="name"
                        placeholder="Contoh: Rina Wijaya"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={isPending}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="wiz-org">
                        Organisasi / Sekolah{" "}
                        <span className="font-normal text-muted-foreground">
                          (opsional)
                        </span>
                      </Label>
                      <Input
                        id="wiz-org"
                        placeholder="OSIS SMAN 1 Bandung"
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        disabled={isPending}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="wiz-email">Email</Label>
                    <Input
                      id="wiz-email"
                      type="email"
                      autoComplete="email"
                      placeholder="panitia@organisasi.id"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isPending}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="wiz-password">Password</Label>
                    <Input
                      id="wiz-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Minimal 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isPending}
                      required
                    />
                  </div>

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    >
                      {error}
                    </p>
                  ) : null}
                </form>
              </CardContent>
              <CardFooter className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  className="gap-1.5"
                  onClick={() => setStep(1)}
                  disabled={isPending}
                >
                  <ArrowLeft className="size-4" />
                  Ubah Modul
                </Button>
                <Button
                  type="submit"
                  form="register-wizard-form"
                  disabled={isPending}
                  className="w-full gap-2 bg-[#2B468B] px-6 text-white transition-transform duration-150 hover:bg-[#233A73] active:scale-[0.97] sm:w-auto"
                >
                  {isPending
                    ? "Membuat Akun..."
                    : selectedIds.length > 0
                      ? "Daftar & Buat Event"
                      : "Daftar Sekarang"}
                  <ArrowRight className="size-4" />
                </Button>
              </CardFooter>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card className="bg-white shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Layers className="size-4 text-[#2B468B]" />
                    Ringkasan Modul Pilihan
                  </CardTitle>
                  <Badge variant="secondary">
                    {selectedModules.length} modul
                  </Badge>
                </div>
                <CardDescription>
                  Dapat diubah lagi nanti saat membuat event.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedModules.length === 0 ? (
                  <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
                    Belum ada modul dipilih. Anda bisa memilihnya nanti di
                    dashboard.
                  </p>
                ) : (
                  selectedModules.map((mod) => (
                    <div
                      key={mod.id}
                      className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: mod.color || "#2B468B" }}
                        >
                          <ModuleIcon name={mod.icon} className="size-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#2B2F36]">
                            {mod.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatRupiah(mod.price)} / event
                          </p>
                        </div>
                      </div>
                      {mod.id === requiredId ? (
                        <Badge variant="outline" className="text-[10px]">
                          Wajib
                        </Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleSelect(mod.id)}
                          className="text-xs font-medium text-muted-foreground hover:text-[#D6000D]"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  ))
                )}

                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-sm font-medium text-muted-foreground">
                    Estimasi total / event
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-[#2B468B]">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <ModuleDetailModal
        moduleItem={activeModule}
        open={modalOpen}
        onOpenChange={setModalOpen}
        isSelected={activeModule ? selectedIds.includes(activeModule.id) : false}
        onToggleSelect={toggleSelect}
      />
    </div>
  );
}
