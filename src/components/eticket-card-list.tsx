"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { toPng } from "html-to-image";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Ticket,
  User,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface ETicketCardItem {
  id: string;
  ticketToken: string;
  ticketCode: string;
  tierName: string;
  status: string;
  usedAtIso: string | null;
}

interface ETicketCardListProps {
  eventTitle: string;
  eventDateLabel: string;
  buyerName: string;
  supportedSchool: string | null;
  items: ETicketCardItem[];
}

function formatDateTimeId(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function ETicketCardList({
  eventTitle,
  eventDateLabel,
  buyerName,
  supportedSchool,
  items,
}: ETicketCardListProps) {
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleDownloadPng(item: ETicketCardItem) {
    const node = cardRefs.current[item.id];
    if (!node) return;
    setErrorMsg(null);
    setDownloadingId(item.id);
    try {
      const rect = node.getBoundingClientRect();
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#FFFFFF",
        width: Math.ceil(rect.width),
        height: Math.ceil(rect.height),
        style: {
          margin: "0",
          transform: "none",
          boxShadow: "none",
        },
      });
      const link = document.createElement("a");
      link.download = `E-Ticket-${item.ticketCode}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setErrorMsg(
        `Gagal membuat gambar PNG untuk tiket ${item.ticketCode}. Anda tetap dapat menyimpan tangkapan layar halaman ini.`
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleCopyCode(item: ETicketCardItem) {
    try {
      await navigator.clipboard.writeText(item.ticketCode);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API may be blocked in some contexts; fail silently
    }
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#D6000D]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {items.map((item, idx) => {
        const isActive = item.status === "ACTIVE";
        const isUsed = item.status === "USED";
        const isVoid = item.status === "VOID";
        const usedTimestamp = formatDateTimeId(item.usedAtIso);

        return (
          <div key={item.id} className="mx-auto w-full max-w-sm space-y-2.5">
            {/* Printable E-Ticket Card */}
            <div
              ref={(el) => {
                cardRefs.current[item.id] = el;
              }}
              className="w-full overflow-hidden rounded-2xl border border-border bg-white shadow-sm"
            >
              {/* Brand header */}
              <div className="relative bg-[#2B468B] px-5 pb-5 pt-4 text-white">
                <div className="absolute inset-x-0 bottom-0 h-1 bg-[#D6000D]" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/90">
                    <Ticket className="size-3.5" />
                    <span>PointKu E-Ticket</span>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                    #{idx + 1} / {items.length}
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg font-extrabold leading-snug">
                  {eventTitle}
                </h2>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/85">
                  <Calendar className="size-3.5 shrink-0" />
                  <span>{eventDateLabel}</span>
                </div>
              </div>

              {/* Ticket body */}
              <div className="space-y-4 px-5 py-5">
                {/* Status badge */}
                <div className="flex justify-center">
                  {isActive && (
                    <Badge className="gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50">
                      <CheckCircle2 className="size-3.5" />
                      AKTIF / BELUM DIGUNAKAN
                    </Badge>
                  )}
                  {isUsed && (
                    <Badge className="gap-1.5 rounded-full bg-red-50 px-3.5 py-1 text-xs font-bold text-[#D6000D] ring-1 ring-red-200 hover:bg-red-50">
                      <XCircle className="size-3.5" />
                      SUDAH DIGUNAKAN
                    </Badge>
                  )}
                  {isVoid && (
                    <Badge className="gap-1.5 rounded-full bg-slate-100 px-3.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100">
                      <XCircle className="size-3.5" />
                      DIBATALKAN
                    </Badge>
                  )}
                </div>

                {isUsed && usedTimestamp && (
                  <p className="text-center text-xs font-medium text-[#D6000D]">
                    Check-in pada {usedTimestamp}
                  </p>
                )}

                {/* QR Code */}
                <div className="flex flex-col items-center">
                  <div
                    className={`rounded-2xl border-2 bg-white p-4 shadow-xs ${
                      isActive
                        ? "border-[#2B468B]/20"
                        : "border-slate-200 opacity-50 grayscale"
                    }`}
                  >
                    <QRCodeCanvas
                      value={item.ticketToken}
                      size={210}
                      level="M"
                      includeMargin={false}
                      fgColor="#2B2F36"
                      bgColor="#FFFFFF"
                    />
                  </div>
                  <p className="mt-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Kode Cadangan Gate
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.18em] text-[#2B2F36]">
                    {item.ticketCode}
                  </p>
                </div>

                {/* Perforated divider */}
                <div className="border-t border-dashed border-border pt-4">
                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Ticket className="size-3.5" />
                        Kategori
                      </span>
                      <span className="text-right font-bold text-[#2B468B]">
                        {item.tierName}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <User className="size-3.5" />
                        Pembeli
                      </span>
                      <span className="text-right font-semibold text-[#2B2F36]">
                        {buyerName}
                      </span>
                    </div>
                    {supportedSchool && (
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Users className="size-3.5" />
                          Dukungan
                        </span>
                        <span className="text-right font-semibold text-[#2B2F36]">
                          {supportedSchool}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer hint */}
              <div className="bg-[#F8FAFC] px-5 py-2.5 text-center text-[11px] text-muted-foreground">
                Tunjukkan QR Code atau kode pendek di atas kepada petugas gate.
              </div>
            </div>

            {/* Action buttons (excluded from PNG download) */}
            <div className="mx-auto flex w-full max-w-sm items-center gap-2">
              <Button
                type="button"
                onClick={() => handleDownloadPng(item)}
                disabled={downloadingId === item.id}
                className="flex-1 rounded-xl bg-[#2B468B] font-semibold text-white hover:bg-[#223973]"
              >
                {downloadingId === item.id ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 size-4" />
                    Download E-Ticket (PNG)
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => handleCopyCode(item)}
                className="size-10 shrink-0 rounded-xl border-border"
                title="Salin kode pendek"
                aria-label={`Salin kode tiket ${item.ticketCode}`}
              >
                {copiedId === item.id ? (
                  <Check className="size-4 text-emerald-600" />
                ) : (
                  <Copy className="size-4 text-[#2B2F36]" />
                )}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
