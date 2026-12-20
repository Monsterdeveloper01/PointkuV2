"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Keyboard,
  Loader2,
  QrCode,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ScanApiResponse {
  ok?: boolean;
  status?: string;
  message?: string;
  usedAt?: string | null;
  ticket?: {
    ticketCode?: string;
    buyerName?: string;
    tierName?: string;
    supportedSchool?: string | null;
  };
}

interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  code: string;
  status: "VALID" | "ALREADY_USED" | "INVALID" | "DEMO";
  headline: string;
  detail: string;
  supportedSchool?: string | null;
}

interface TicketGateScannerProps {
  eventId?: string;
  mode: "panitia" | "judge";
}

function formatTimeNow(): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

export function TicketGateScanner({ eventId, mode }: TicketGateScannerProps) {
  const reactId = useId();
  const scannerRegionId = `pointku-qr-reader-${reactId.replace(/[:]/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isMountedRef = useRef(true);
  const isProcessingRef = useRef(false);
  const lastScannedRef = useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [lastResult, setLastResult] = useState<ScanHistoryEntry | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop errors if camera was already halted
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    if (isMountedRef.current) {
      setCameraActive(false);
      setCameraLoading(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      void stopCamera();
    };
  }, [stopCamera]);

  const verifyCode = useCallback(
    async (rawCode: string, source: "camera" | "manual") => {
      const code = rawCode.trim();
      if (!code) return;

      const now = Date.now();
      if (
        source === "camera" &&
        lastScannedRef.current.code === code &&
        now - lastScannedRef.current.at < 3000
      ) {
        return;
      }
      if (isProcessingRef.current) return;

      isProcessingRef.current = true;
      lastScannedRef.current = { code, at: now };
      if (isMountedRef.current) setVerifying(true);

      try {
        const res = await fetch("/api/tickets/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            ...(eventId ? { eventId } : {}),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as ScanApiResponse;

        let entryStatus: ScanHistoryEntry["status"] = "INVALID";
        let headline = "TIKET TIDAK VALID";
        let detail = data.message || "Kode tiket tidak dikenali.";

        if (data.status === "VALID" && data.ok) {
          entryStatus = "VALID";
          const buyer = data.ticket?.buyerName || "Pembeli";
          const tier = data.ticket?.tierName || "Tiket";
          headline = `TIKET VALID — ${buyer} / ${tier}`;
          detail = data.ticket?.ticketCode
            ? `Kode: ${data.ticket.ticketCode}`
            : "Check-in berhasil dicatat.";
        } else if (data.status === "ALREADY_USED") {
          entryStatus = "ALREADY_USED";
          headline = data.message || "SUDAH DIGUNAKAN";
          detail = [
            data.ticket?.buyerName,
            data.ticket?.tierName,
            data.ticket?.ticketCode,
          ]
            .filter(Boolean)
            .join(" • ");
        } else if (data.status === "DEMO") {
          entryStatus = "DEMO";
          headline = "MODE DEMO (HANYA LIHAT)";
          detail = data.message || "Scan tiket dinonaktifkan di mode demo.";
        } else {
          entryStatus = "INVALID";
          headline = "TIKET TIDAK VALID";
          detail =
            data.message || "Tiket tidak ditemukan atau telah dibatalkan.";
        }

        const entry: ScanHistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatTimeNow(),
          code: data.ticket?.ticketCode || code,
          status: entryStatus,
          headline,
          detail,
          supportedSchool: data.ticket?.supportedSchool ?? null,
        };

        if (isMountedRef.current) {
          setLastResult(entry);
          setHistory((prev) => [entry, ...prev].slice(0, 25));
          if (source === "manual") {
            setManualCode("");
          }
        }
      } catch {
        const entry: ScanHistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatTimeNow(),
          code,
          status: "INVALID",
          headline: "GAGAL MEMVERIFIKASI",
          detail: "Gangguan jaringan saat menghubungi server. Coba lagi.",
        };
        if (isMountedRef.current) {
          setLastResult(entry);
          setHistory((prev) => [entry, ...prev].slice(0, 25));
        }
      } finally {
        isProcessingRef.current = false;
        if (isMountedRef.current) setVerifying(false);
      }
    },
    [eventId]
  );

  async function startCamera() {
    setCameraError(null);
    setCameraLoading(true);
    await stopCamera();

    // Wait a tick so the scanner container has real layout dimensions
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));

    const config = {
      fps: 10,
      qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
        const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
        const size = Math.max(160, Math.min(260, Math.floor(minEdge * 0.7)));
        return { width: size, height: size };
      },
    };

    try {
      const instance = new Html5Qrcode(scannerRegionId);
      scannerRef.current = instance;

      try {
        await instance.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            void verifyCode(decodedText, "camera");
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch {
        // Fallback for laptop/desktop webcams that don't expose "environment"
        const cameras = await Html5Qrcode.getCameras().catch(() => []);
        const fallbackCamera = cameras[0]?.id ?? { facingMode: "user" };
        await instance.start(
          fallbackCamera,
          config,
          (decodedText) => {
            void verifyCode(decodedText, "camera");
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      }

      if (isMountedRef.current) {
        setCameraActive(true);
        setCameraLoading(false);
      }
    } catch {
      await stopCamera();
      if (isMountedRef.current) {
        setCameraError(
          "Tidak dapat mengakses kamera. Pastikan izin kamera diberikan pada browser atau gunakan input kode manual di bawah."
        );
      }
    }
  }

  function handleManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!manualCode.trim() || verifying) return;
    void verifyCode(manualCode, "manual");
  }

  return (
    <div className="space-y-5">
      {/* Big Clear Result Banner */}
      {lastResult && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border-2 p-5 shadow-sm transition-all ${
            lastResult.status === "VALID"
              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
              : lastResult.status === "DEMO"
                ? "border-amber-400 bg-amber-50 text-amber-950"
                : "border-[#D6000D] bg-red-50 text-red-950"
          }`}
        >
          <div className="flex items-start gap-3.5">
            {lastResult.status === "VALID" ? (
              <CheckCircle2 className="mt-0.5 size-9 shrink-0 text-emerald-600" />
            ) : lastResult.status === "DEMO" ? (
              <AlertTriangle className="mt-0.5 size-9 shrink-0 text-amber-600" />
            ) : (
              <XCircle className="mt-0.5 size-9 shrink-0 text-[#D6000D]" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-lg font-extrabold leading-snug sm:text-xl">
                {lastResult.headline}
              </p>
              {lastResult.detail && (
                <p className="text-sm font-medium opacity-85">
                  {lastResult.detail}
                </p>
              )}
              {lastResult.supportedSchool && (
                <p className="text-xs font-semibold opacity-80">
                  Dukungan: {lastResult.supportedSchool}
                </p>
              )}
              <p className="pt-1 text-xs opacity-70">
                Pukul {lastResult.timestamp}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Camera Scanner Card */}
      <Card className="border-border/80 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-[#2B468B]/10 text-[#2B468B]">
                <QrCode className="size-4" />
              </div>
              <div>
                <CardTitle className="text-base text-[#2B2F36]">
                  Pemindai QR Gate
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {mode === "panitia"
                    ? "Mode Panitia — Arahkan kamera ke E-Ticket suporter."
                    : "Mode Petugas Gate — Scan QR Code untuk check-in masuk."}
                </p>
              </div>
            </div>
            {verifying && (
              <Badge className="gap-1.5 bg-[#2B468B]/10 text-[#2B468B] hover:bg-[#2B468B]/10">
                <Loader2 className="size-3 animate-spin" />
                Memeriksa...
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative mx-auto w-full max-w-lg overflow-hidden rounded-xl border border-border bg-[#2B2F36]">
            {/* Always visible in layout so Html5Qrcode measures real width/height before start() */}
            <div
              id={scannerRegionId}
              className={`w-full [&_video]:mx-auto [&_video]:!h-auto [&_video]:!w-full [&_video]:object-cover ${
                cameraActive || cameraLoading ? "min-h-[280px]" : "min-h-[220px]"
              }`}
            />
            {!cameraActive && !cameraLoading && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#2B2F36] px-4 py-8 text-center text-white/80">
                <Camera className="size-10 opacity-75" />
                <p className="max-w-xs text-sm">
                  Tekan tombol <strong>Mulai Kamera</strong> untuk memindai QR
                  Code tiket menggunakan kamera HP atau laptop.
                </p>
              </div>
            )}
            {cameraLoading && !cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#2B2F36]/90 px-4 text-center text-white/90">
                <Loader2 className="size-7 animate-spin" />
                <p className="text-xs font-medium">Menyiapkan kamera...</p>
              </div>
            )}
          </div>

          {cameraError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {!cameraActive ? (
              <Button
                type="button"
                onClick={startCamera}
                disabled={cameraLoading}
                className="flex-1 rounded-xl bg-[#2B468B] font-semibold text-white hover:bg-[#223973]"
              >
                {cameraLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Membuka Kamera...
                  </>
                ) : (
                  <>
                    <Camera className="mr-2 size-4" />
                    Mulai Kamera
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => void stopCamera()}
                className="flex-1 rounded-xl border-[#D6000D]/40 font-semibold text-[#D6000D] hover:bg-red-50 hover:text-[#D6000D]"
              >
                <CameraOff className="mr-2 size-4" />
                Hentikan Kamera
              </Button>
            )}
          </div>

          {/* Manual short code input */}
          <div className="border-t border-border/80 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#2B2F36]">
              <Keyboard className="size-3.5 text-[#2B468B]" />
              Input Kode Pendek Manual (Cadangan)
            </p>
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <Input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Contoh: PK-8F4A2"
                disabled={verifying}
                className="font-mono uppercase tracking-wider"
                autoComplete="off"
                autoCapitalize="characters"
              />
              <Button
                type="submit"
                disabled={verifying || !manualCode.trim()}
                className="shrink-0 rounded-xl bg-[#2B2F36] font-semibold text-white hover:bg-[#1e2126]"
              >
                {verifying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Cek Tiket"
                )}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>

      {/* Recent Scan History */}
      <Card className="border-border/80 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-[#2B468B]" />
              <CardTitle className="text-sm font-bold text-[#2B2F36]">
                Riwayat Scan Sesi Ini ({history.length})
              </CardTitle>
            </div>
            {history.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setHistory([])}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-[#D6000D]"
              >
                <Trash2 className="mr-1 size-3.5" />
                Bersihkan
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Belum ada tiket yang dipindai pada sesi ini.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate font-semibold ${
                        item.status === "VALID"
                          ? "text-emerald-700"
                          : item.status === "DEMO"
                            ? "text-amber-700"
                            : "text-[#D6000D]"
                      }`}
                    >
                      {item.headline}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge
                      className={
                        item.status === "VALID"
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                          : item.status === "DEMO"
                            ? "bg-amber-50 text-amber-700 hover:bg-amber-50"
                            : "bg-red-50 text-[#D6000D] hover:bg-red-50"
                      }
                    >
                      {item.status === "VALID"
                        ? "VALID"
                        : item.status === "ALREADY_USED"
                          ? "TERPAKAI"
                          : item.status === "DEMO"
                            ? "DEMO"
                            : "INVALID"}
                    </Badge>
                    <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                      {item.timestamp}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
