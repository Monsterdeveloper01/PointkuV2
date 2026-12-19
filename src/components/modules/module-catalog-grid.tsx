"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Info } from "lucide-react";
import { ModuleDetailModal } from "@/components/modules/module-detail-modal";
import { ModuleIcon, type CatalogModule } from "@/components/modules/module-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import { cn } from "@/lib/utils";

export function ModuleCatalogGrid({
  modules,
  mode,
}: {
  modules: CatalogModule[];
  mode: "showcase" | "picker";
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    mode === "picker"
      ? modules.filter((m) => !m.comingSoon).map((m) => m.id)
      : []
  );
  const [activeModule, setActiveModule] = useState<CatalogModule | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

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

  const nextHref =
    selectedIds.length > 0
      ? `/events/new?modules=${encodeURIComponent(selectedIds.join(","))}`
      : "/events/new";

  return (
    <div className={mode === "picker" ? "pb-28" : undefined}>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {modules.map((mod) => {
          const isRequired = mod.slug === "rubric";
          const isSelected =
            (mode === "picker" && isRequired) || selectedIds.includes(mod.id);
          const accentColor = mod.color || "#2B468B";

          return (
            <div
              key={mod.id}
              role={
                mode === "picker" && !mod.comingSoon && !isRequired
                  ? "button"
                  : undefined
              }
              tabIndex={
                mode === "picker" && !mod.comingSoon && !isRequired
                  ? 0
                  : undefined
              }
              aria-pressed={
                mode === "picker" && !mod.comingSoon && !isRequired
                  ? isSelected
                  : undefined
              }
              onClick={() => {
                if (mode === "picker" && !mod.comingSoon && !isRequired) {
                  toggleSelect(mod.id);
                } else {
                  openDetail(mod);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (mode === "picker" && !mod.comingSoon && !isRequired) {
                    toggleSelect(mod.id);
                  } else {
                    openDetail(mod);
                  }
                }
              }}
              className={cn(
                "group relative flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                mod.comingSoon
                  ? "border-border/80 opacity-85 hover:shadow-sm"
                  : mode === "picker" && isSelected
                    ? "border-primary bg-primary/[0.025] shadow-md ring-2 ring-primary/20"
                    : "border-border hover:border-primary/40 hover:shadow-md"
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
                  ) : mode === "picker" ? (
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
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-white text-transparent"
                        )}
                        aria-hidden="true"
                      >
                        <Check className="size-3.5 stroke-[3]" />
                      </div>
                    </div>
                  ) : isRequired ? (
                    <Badge className="bg-[#2B468B] text-[11px] text-white">
                      Wajib
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-[#2B468B]/25 bg-[#EEF2FA] text-[11px] text-[#1E336B]"
                    >
                      Aktif
                    </Badge>
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  <h3 className="text-base font-bold tracking-tight text-foreground">
                    {mod.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {mod.summary ?? mod.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5">
                <span className="text-sm font-semibold tabular-nums text-foreground">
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
        moduleItem={activeModule}
        open={modalOpen}
        onOpenChange={setModalOpen}
        isSelected={activeModule ? selectedIds.includes(activeModule.id) : false}
        onToggleSelect={mode === "picker" ? toggleSelect : undefined}
        ctaHref={mode === "showcase" ? "/register" : undefined}
      />

      {mode === "picker" ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-foreground">
                {selectedIds.length} modul dipilih
              </span>
              <span className="text-muted-foreground">
                Estimasi total:{" "}
                <strong className="text-base font-bold tabular-nums text-primary">
                  {formatRupiah(totalPrice)}
                </strong>{" "}
                / event
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard">Lewati ke Dashboard</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="gap-1.5 bg-primary text-primary-foreground transition-transform duration-150 hover:bg-primary/90 active:scale-[0.97]"
              >
                <Link href={nextHref}>
                  Lanjutkan ke Buat Event
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
