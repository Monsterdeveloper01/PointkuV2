"use client";

import Link from "next/link";
import { Check, CheckCircle2, Sparkles } from "lucide-react";
import { ModuleIcon, type CatalogModule } from "@/components/modules/module-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatRupiah } from "@/core/cart";

export function ModuleDetailModal({
  moduleItem,
  open,
  onOpenChange,
  isSelected,
  onToggleSelect,
  ctaHref,
}: {
  moduleItem: CatalogModule | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  ctaHref?: string;
}) {
  if (!moduleItem) return null;

  const accentColor = moduleItem.color || "#2B468B";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <div className="flex items-start gap-4 pr-6">
            <div
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <ModuleIcon name={moduleItem.icon} className="size-7" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-xl font-bold">
                  {moduleItem.name}
                </DialogTitle>
                {moduleItem.comingSoon ? (
                  <Badge variant="secondary">Segera Hadir</Badge>
                ) : null}
              </div>
              <p className="text-sm font-semibold text-primary">
                {formatRupiah(moduleItem.price)}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  / event
                </span>
              </p>
            </div>
          </div>
          <DialogDescription className="text-sm leading-relaxed text-foreground/80">
            {moduleItem.description ?? moduleItem.summary}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {moduleItem.features.length > 0 ? (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Fitur Utama
              </h4>
              <ul className="space-y-2">
                {moduleItem.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-sm text-foreground"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0"
                      style={{ color: accentColor }}
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {moduleItem.useCase ? (
            <div className="rounded-lg border bg-[#F8FAFC] p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="size-3.5 text-[#D6000D]" />
                Cocok Untuk
              </p>
              <p className="mt-1 text-sm text-foreground">
                {moduleItem.useCase}
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter className="mt-2 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>

          {moduleItem.comingSoon ? (
            <Button type="button" disabled variant="secondary">
              Segera Hadir
            </Button>
          ) : moduleItem.slug === "rubric" && onToggleSelect ? (
            <Button type="button" disabled variant="secondary" className="gap-1.5">
              <Check className="size-4" />
              Modul Wajib (Termasuk)
            </Button>
          ) : onToggleSelect ? (
            <Button
              type="button"
              onClick={() => {
                onToggleSelect(moduleItem.id);
                onOpenChange(false);
              }}
              variant={isSelected ? "outline" : "default"}
              className="gap-1.5 transition-transform duration-150 active:scale-[0.98]"
            >
              {isSelected ? (
                <>
                  <Check className="size-4" />
                  Batalkan Pilihan
                </>
              ) : (
                "Pilih Modul Ini"
              )}
            </Button>
          ) : ctaHref ? (
            <Button
              asChild
              className="transition-transform duration-150 active:scale-[0.98]"
            >
              <Link href={ctaHref}>Pilih Modul Ini</Link>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
