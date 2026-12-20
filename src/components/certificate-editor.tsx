"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Italic,
  Plus,
  QrCode,
  Save,
  Trash2,
  Type,
  Underline,
  Upload,
} from "lucide-react";
import QRCode from "qrcode";
import { saveCertificateTemplateAction } from "@/app/events/[id]/certificates/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CERTIFICATE_GOOGLE_FONTS,
  CERTIFICATE_GOOGLE_FONTS_URL,
  CERTIFICATE_VARIABLES,
  createDefaultQrElement,
  createDefaultTextElement,
  resolveElementText,
  type CertificateElement,
  type CertificateRecipient,
  type CertificateTargetType,
} from "@/modules/certificates/types";

export interface EditableTemplateData {
  id: string | null;
  name: string;
  categoryId: string | null;
  targetType: CertificateTargetType;
  backgroundUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  elements: CertificateElement[];
}

export function CertificateEditor({
  eventId,
  categories,
  recipients,
  initialTemplate,
  onSaved,
}: {
  eventId: string;
  categories: { id: string; name: string }[];
  recipients: CertificateRecipient[];
  initialTemplate: EditableTemplateData;
  onSaved?: (templateId: string) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [templateId, setTemplateId] = useState<string | null>(initialTemplate.id);
  const [name, setName] = useState(initialTemplate.name);
  const [categoryId, setCategoryId] = useState(initialTemplate.categoryId ?? "");
  const [targetType, setTargetType] = useState<CertificateTargetType>(
    initialTemplate.targetType
  );
  const [backgroundUrl, setBackgroundUrl] = useState(
    initialTemplate.backgroundUrl
  );
  const [canvasWidth, setCanvasWidth] = useState(initialTemplate.canvasWidth);
  const [canvasHeight, setCanvasHeight] = useState(initialTemplate.canvasHeight);
  const [elements, setElements] = useState<CertificateElement[]>(
    initialTemplate.elements
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialTemplate.elements[0]?.id ?? null
  );
  const [previewKey, setPreviewKey] = useState<string>(
    recipients.find((r) => r.isWinner)?.key ?? recipients[0]?.key ?? "SAMPLE"
  );
  const [uploadingBg, setUploadingBg] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Drag & snap guide state
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(800);
  const [snapV, setSnapV] = useState(false);
  const [snapH, setSnapH] = useState(false);
  const draggingRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);
  const resizingRef = useRef<{
    id: string;
    handle: "nw" | "ne" | "sw" | "se" | "w" | "e";
    type: "text" | "qrcode";
    startX: number;
    startY: number;
    origFontSize: number;
    origWidthPct: number;
  } | null>(null);

  // QR preview cache
  const [qrPreviewMap, setQrPreviewMap] = useState<Record<string, string>>({});

  // Load Google Fonts stylesheet once
  useEffect(() => {
    const id = "pointku-cert-google-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = CERTIFICATE_GOOGLE_FONTS_URL;
    document.head.appendChild(link);
  }, []);

  // Track rendered canvas box width for accurate WYSIWYG font scaling
  useEffect(() => {
    const el = canvasBoxRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setBoxWidth(w);
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [backgroundUrl]);

  const previewVariables = useMemo(() => {
    const found = recipients.find((r) => r.key === previewKey);
    if (found) return found.variables;
    const fallback: Record<string, string> = {};
    for (const v of CERTIFICATE_VARIABLES) {
      fallback[v.token] = v.sample;
    }
    return fallback;
  }, [recipients, previewKey]);

  // Keep latest selectedId & elements in refs for non-passive native wheel listener
  const wheelStateRef = useRef({ selectedId, elements });
  useEffect(() => {
    wheelStateRef.current = { selectedId, elements };
  }, [selectedId, elements]);

  // Native non-passive wheel listener so preventDefault() never warns in Chrome
  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box) return;

    function onNativeWheel(e: WheelEvent) {
      const { selectedId: selId, elements: els } = wheelStateRef.current;
      if (!selId) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const hitEl = target.closest("[data-cert-el-id]");
      if (!hitEl || hitEl.getAttribute("data-cert-el-id") !== selId) return;

      const el = els.find((item) => item.id === selId);
      if (!el) return;

      e.preventDefault();
      e.stopPropagation();

      const dir = e.deltaY < 0 ? 1 : -1;
      if (el.type === "qrcode") {
        const nextWidth =
          Math.round(Math.min(35, Math.max(4, el.maxWidthPct + dir * 0.8)) * 10) /
          10;
        setElements((prev) =>
          prev.map((item) =>
            item.id === selId ? { ...item, maxWidthPct: nextWidth } : item
          )
        );
      } else {
        const step = el.fontSize >= 80 ? 3 : 2;
        const nextSize = Math.min(300, Math.max(8, el.fontSize + dir * step));
        const scale = el.fontSize > 0 ? nextSize / el.fontSize : 1;
        const nextWidth =
          Math.round(Math.min(95, Math.max(8, el.maxWidthPct * scale)) * 10) / 10;
        setElements((prev) =>
          prev.map((item) =>
            item.id === selId
              ? { ...item, fontSize: nextSize, maxWidthPct: nextWidth }
              : item
          )
        );
      }
    }

    box.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => box.removeEventListener("wheel", onNativeWheel);
  }, [backgroundUrl]);

  // Pre-generate QR preview images
  useEffect(() => {
    let active = true;
    const qrEls = elements.filter((e) => e.type === "qrcode");
    if (qrEls.length === 0) return;

    Promise.all(
      qrEls.map(async (el) => {
        const text = resolveElementText(el.content, previewVariables);
        try {
          const url = await QRCode.toDataURL(text, {
            width: 240,
            margin: 1,
            color: { dark: el.color || "#111827", light: "#FFFFFF" },
          });
          return [el.id, url] as const;
        } catch {
          return [el.id, ""] as const;
        }
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [k, v] of entries) {
        if (v) next[k] = v;
      }
      setQrPreviewMap(next);
    });

    return () => {
      active = false;
    };
  }, [elements, previewVariables]);

  const selected = elements.find((e) => e.id === selectedId) ?? null;
  const scaleFactor = boxWidth / (canvasWidth || 1920);

  function updateElement(id: string, patch: Partial<CertificateElement>) {
    setElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...patch } : el))
    );
  }

  function addVariable(token: string, label: string) {
    const el = createDefaultTextElement(token, label, 50);
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  }

  function addFreeText() {
    const el = createDefaultTextElement("Teks Kustom / {{pembina}}", "Teks Kustom", 62);
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  }

  function addQrCode() {
    const el = createDefaultQrElement();
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  }

  function duplicateSelected() {
    if (!selected) return;
    const copy: CertificateElement = {
      ...selected,
      id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      xPct: Math.min(95, selected.xPct + 3),
      yPct: Math.min(95, selected.yPct + 4),
    };
    setElements((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!selected) return;
    setElements((prev) => prev.filter((e) => e.id !== selected.id));
    setSelectedId(null);
  }

  function moveLayer(direction: "forward" | "backward") {
    if (!selected) return;
    setElements((prev) => {
      const idx = prev.findIndex((e) => e.id === selected.id);
      if (idx === -1) return prev;
      const target = direction === "forward" ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  async function handleUploadBackground(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/events/${eventId}/certificates/upload`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        backgroundUrl?: string;
        canvasWidth?: number;
        canvasHeight?: number;
      };
      if (!res.ok || !data.ok || !data.backgroundUrl) {
        setMessage({
          type: "error",
          text: data.error || "Gagal mengupload gambar template.",
        });
        return;
      }

      setBackgroundUrl(data.backgroundUrl);
      if (data.canvasWidth) setCanvasWidth(data.canvasWidth);
      if (data.canvasHeight) setCanvasHeight(data.canvasHeight);
      setMessage({
        type: "success",
        text: `Template background berhasil diupload (${data.canvasWidth}×${data.canvasHeight} px).`,
      });
    } catch {
      setMessage({
        type: "error",
        text: "Terjadi kesalahan jaringan saat mengupload template.",
      });
    } finally {
      setUploadingBg(false);
    }
  }

  function handlePointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    el: CertificateElement
  ) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(el.id);
    draggingRef.current = {
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: el.xPct,
      origYPct: el.yPct,
    };
  }

  function handleResizeStart(
    e: React.PointerEvent<HTMLDivElement>,
    el: CertificateElement,
    handle: "nw" | "ne" | "sw" | "se" | "w" | "e"
  ) {
    e.stopPropagation();
    e.preventDefault();
    setSelectedId(el.id);
    draggingRef.current = null;
    resizingRef.current = {
      id: el.id,
      handle,
      type: el.type,
      startX: e.clientX,
      startY: e.clientY,
      origFontSize: el.fontSize,
      origWidthPct: el.maxWidthPct,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const resize = resizingRef.current;
    const box = canvasBoxRef.current;
    if (resize && box) {
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dx = e.clientX - resize.startX;
      const dy = e.clientY - resize.startY;
      const signX = resize.handle.includes("e") ? 1 : -1;
      const signY = resize.handle.includes("s") ? 1 : -1;

      if (resize.handle === "w" || resize.handle === "e") {
        // Resize wrap box width symmetrically around center anchor
        const deltaPct = (dx * signX * 2 / rect.width) * 100;
        const nextWidth = Math.round(
          Math.min(95, Math.max(5, resize.origWidthPct + deltaPct)) * 10
        ) / 10;
        updateElement(resize.id, { maxWidthPct: nextWidth });
        return;
      }

      // Corner drag: proportional scale (fontSize for text, maxWidthPct for QR)
      const diagonalDelta = (dx * signX + dy * signY) / 2;
      if (resize.type === "qrcode") {
        const deltaPct = (diagonalDelta * 2 / rect.width) * 100;
        const nextWidth = Math.round(
          Math.min(35, Math.max(4, resize.origWidthPct + deltaPct)) * 10
        ) / 10;
        updateElement(resize.id, { maxWidthPct: nextWidth });
      } else {
        const nextFont = Math.round(
          Math.min(300, Math.max(8, resize.origFontSize + diagonalDelta * 0.65))
        );
        const scale = resize.origFontSize > 0 ? nextFont / resize.origFontSize : 1;
        const nextWidth =
          Math.round(Math.min(95, Math.max(8, resize.origWidthPct * scale)) * 10) / 10;
        updateElement(resize.id, {
          fontSize: nextFont,
          maxWidthPct: nextWidth,
        });
      }
      return;
    }

    const drag = draggingRef.current;
    if (!drag || !box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
    let nextX = Math.max(0, Math.min(100, drag.origXPct + dxPct));
    let nextY = Math.max(0, Math.min(100, drag.origYPct + dyPct));

    // Snap to vertical / horizontal center within 1.2%
    const snappedX = Math.abs(nextX - 50) <= 1.2;
    const snappedY = Math.abs(nextY - 50) <= 1.2;
    if (snappedX) nextX = 50;
    if (snappedY) nextY = 50;
    setSnapV(snappedX);
    setSnapH(snappedY);

    updateElement(drag.id, {
      xPct: Math.round(nextX * 10) / 10,
      yPct: Math.round(nextY * 10) / 10,
    });
  }

  function handlePointerUp() {
    draggingRef.current = null;
    resizingRef.current = null;
    setSnapV(false);
    setSnapH(false);
  }

  function handleSaveTemplate() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveCertificateTemplateAction(eventId, {
        templateId,
        name,
        categoryId: categoryId || null,
        targetType,
        backgroundUrl,
        canvasWidth,
        canvasHeight,
        elements,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setTemplateId(result.templateId);
      setMessage({
        type: "success",
        text: "Template sertifikat berhasil disimpan.",
      });
      onSaved?.(result.templateId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <Card className="bg-white">
        <CardContent className="flex flex-wrap items-end justify-between gap-3 py-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
            <div className="space-y-1">
              <Label htmlFor="tpl-name" className="text-xs">
                Nama Template
              </Label>
              <Input
                id="tpl-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Template Juara Utama"
                disabled={isPending}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tpl-target" className="text-xs">
                Target Penerima
              </Label>
              <select
                id="tpl-target"
                value={targetType}
                onChange={(e) =>
                  setTargetType(e.target.value as CertificateTargetType)
                }
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
              >
                <option value="WINNERS">Juara / Pemenang Saja</option>
                <option value="PARTICIPANTS">Seluruh Peserta</option>
                <option value="ALL">Semua (Juara &amp; Peserta)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tpl-cat" className="text-xs">
                Khusus Jenjang
              </Label>
              <select
                id="tpl-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
              >
                <option value="">Semua Jenjang</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleSaveTemplate}
            disabled={isPending || !backgroundUrl}
            className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
          >
            <Save className="size-4" />
            {isPending ? "Menyimpan..." : "Simpan Template"}
          </Button>
        </CardContent>
      </Card>

      {message ? (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={
            message.type === "error"
              ? "rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive"
              : "rounded-lg border border-emerald-500/40 bg-emerald-50 px-4 py-2 text-sm text-emerald-800"
          }
        >
          {message.text}
        </p>
      ) : null}

      {/* Canva-style spacious layout: Full-width Canvas on top + Elements & Inspector below */}
      <div className="space-y-4">
        {/* Center Panel: Interactive WYSIWYG Canvas (Full Width) */}
        <Card className="bg-[#E5E7EB]/60">
          <CardHeader className="flex flex-col gap-2 border-b bg-white py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#2B2F36]">
                Preview Data Asli:
              </span>
              <select
                value={previewKey}
                onChange={(e) => setPreviewKey(e.target.value)}
                className="h-8 max-w-[280px] rounded-md border border-input bg-background px-2 text-xs shadow-xs outline-none"
              >
                <option value="SAMPLE">Contoh Dummy (Default)</option>
                {recipients.slice(0, 60).map((r) => (
                  <option key={r.key} value={r.key}>
                    [{r.categoryName}] {r.awardTitle} — {r.participantName}
                  </option>
                ))}
              </select>
            </div>
            <Badge variant="outline" className="self-start text-[10px] tabular-nums sm:self-auto">
              {elements.length} layer · {canvasWidth}×{canvasHeight}px · Tarik pojok atau scroll untuk resize
            </Badge>
          </CardHeader>

          <CardContent className="p-3 sm:p-6">
            {!backgroundUrl ? (
              <div className="flex aspect-[1.414/1] max-h-[640px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#2B468B]/30 bg-white text-center text-sm text-muted-foreground">
                <Upload className="mb-2 size-8 text-[#2B468B]/60" />
                <p className="font-semibold text-[#2B2F36]">
                  Upload gambar desain sertifikat Anda terlebih dahulu
                </p>
                <p className="mt-1 text-xs">
                  Gunakan panel <strong>Elemen &amp; Variabel</strong> di bawah → <strong>Upload Template</strong> (PNG/JPG/WEBP).
                </p>
              </div>
            ) : (
              <div
                ref={canvasBoxRef}
                onClick={() => setSelectedId(null)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="relative mx-auto w-full select-none overflow-hidden rounded-lg bg-white shadow-lg"
                style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
              >
                {/* Background Template */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={backgroundUrl}
                  alt="Template sertifikat"
                  draggable={false}
                  className="pointer-events-none size-full object-cover"
                />

                {/* Center Snap Guides */}
                {snapV ? (
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#D6000D]" />
                ) : null}
                {snapH ? (
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#D6000D]" />
                ) : null}

                {/* Draggable Elements */}
                {elements.map((el) => {
                  const isSel = el.id === selectedId;
                  if (el.type === "qrcode") {
                    const sizePx = Math.max(24, (el.maxWidthPct / 100) * boxWidth);
                    return (
                      <div
                        key={el.id}
                        data-cert-el-id={el.id}
                        onPointerDown={(e) => handlePointerDown(e, el)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(el.id);
                        }}
                        style={{
                          left: `${el.xPct}%`,
                          top: `${el.yPct}%`,
                          width: `${sizePx}px`,
                          height: `${sizePx}px`,
                          opacity: el.opacity,
                          transform: "translate(-50%, -50%)",
                        }}
                        className={cn(
                          "absolute cursor-move bg-white p-0.5",
                          isSel
                            ? "ring-2 ring-[#2B468B] ring-offset-1"
                            : "hover:ring-1 hover:ring-[#2B468B]/60"
                        )}
                      >
                        {qrPreviewMap[el.id] ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={qrPreviewMap[el.id]}
                            alt="QR Verifikasi"
                            draggable={false}
                            className="pointer-events-none size-full"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center bg-slate-100 text-[9px] text-slate-500">
                            QR
                          </div>
                        )}
                        {isSel ? (
                          <>
                            <div
                              onPointerDown={(e) => handleResizeStart(e, el, "nw")}
                              className="absolute -top-1.5 -left-1.5 size-3 cursor-nwse-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                              title="Tarik untuk ubah ukuran QR"
                            />
                            <div
                              onPointerDown={(e) => handleResizeStart(e, el, "ne")}
                              className="absolute -top-1.5 -right-1.5 size-3 cursor-nesw-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                              title="Tarik untuk ubah ukuran QR"
                            />
                            <div
                              onPointerDown={(e) => handleResizeStart(e, el, "sw")}
                              className="absolute -bottom-1.5 -left-1.5 size-3 cursor-nesw-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                              title="Tarik untuk ubah ukuran QR"
                            />
                            <div
                              onPointerDown={(e) => handleResizeStart(e, el, "se")}
                              className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                              title="Tarik untuk ubah ukuran QR"
                            />
                          </>
                        ) : null}
                      </div>
                    );
                  }

                  const raw = resolveElementText(el.content, previewVariables);
                  const display = el.uppercase ? raw.toUpperCase() : raw;
                  const scaledFont = Math.max(8, el.fontSize * scaleFactor);
                  const scaledSpacing = el.letterSpacing * scaleFactor;

                  return (
                    <div
                      key={el.id}
                      data-cert-el-id={el.id}
                      onPointerDown={(e) => handlePointerDown(e, el)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                      }}
                      style={{
                        left: `${el.xPct}%`,
                        top: `${el.yPct}%`,
                        width: `${el.maxWidthPct}%`,
                        fontFamily: `"${el.fontFamily}", sans-serif`,
                        fontSize: `${scaledFont}px`,
                        fontWeight: el.bold ? 700 : 400,
                        fontStyle: el.italic ? "italic" : "normal",
                        textDecoration: el.underline ? "underline" : "none",
                        color: el.color,
                        textAlign: el.textAlign,
                        letterSpacing: `${scaledSpacing}px`,
                        lineHeight: el.lineHeight,
                        opacity: el.opacity,
                        textShadow: el.shadow
                          ? `0 ${Math.max(1, scaledFont * 0.04)}px ${Math.max(2, scaledFont * 0.1)}px rgba(0,0,0,0.28)`
                          : "none",
                        transform: "translate(-50%, -50%)",
                      }}
                      className={cn(
                        "absolute cursor-move break-words whitespace-pre-wrap rounded-xs px-1",
                        isSel
                          ? "ring-2 ring-[#2B468B] ring-offset-1"
                          : "hover:ring-1 hover:ring-[#2B468B]/60"
                      )}
                    >
                      {display || "(kosong)"}
                      {isSel ? (
                        <>
                          {/* 4 Canva-style corner handles for fontSize scaling */}
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "nw")}
                            className="absolute -top-1.5 -left-1.5 size-3 cursor-nwse-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                            title="Tarik pojok untuk perbesar / perkecil teks"
                          />
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "ne")}
                            className="absolute -top-1.5 -right-1.5 size-3 cursor-nesw-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                            title="Tarik pojok untuk perbesar / perkecil teks"
                          />
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "sw")}
                            className="absolute -bottom-1.5 -left-1.5 size-3 cursor-nesw-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                            title="Tarik pojok untuk perbesar / perkecil teks"
                          />
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "se")}
                            className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-full border-2 border-[#2B468B] bg-white shadow-xs"
                            title="Tarik pojok untuk perbesar / perkecil teks"
                          />
                          {/* 2 side pill handles for wrap box width */}
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "w")}
                            className="absolute top-1/2 -left-1 h-4 w-1.5 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#2B468B]"
                            title="Tarik sisi untuk atur lebar kotak teks"
                          />
                          <div
                            onPointerDown={(e) => handleResizeStart(e, el, "e")}
                            className="absolute top-1/2 -right-1 h-4 w-1.5 -translate-y-1/2 cursor-ew-resize rounded-full bg-[#2B468B]"
                            title="Tarik sisi untuk atur lebar kotak teks"
                          />
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bottom Dock: Elements & Inspector side-by-side */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Elemen & Variabel */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Elemen &amp; Variabel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cert-bg-file" className="text-xs font-semibold">
                  Background Template
                </Label>
                <label
                  htmlFor="cert-bg-file"
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#2B468B]/40 bg-[#EEF2FA]/50 px-3 py-2.5 text-xs font-semibold text-[#2B468B] hover:bg-[#EEF2FA]"
                >
                  <Upload className="size-3.5" />
                  {uploadingBg ? "Mengupload..." : backgroundUrl ? "Ganti Gambar" : "Upload Template"}
                </label>
                <input
                  id="cert-bg-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handleUploadBackground}
                  disabled={uploadingBg}
                />
                <p className="text-[10px] text-muted-foreground">
                  PNG/JPG/WEBP maks. 8 MB · Rasio asli otomatis ({canvasWidth}×{canvasHeight})
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Variabel Otomatis
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CERTIFICATE_VARIABLES.map((v) => (
                    <Button
                      key={v.token}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 justify-start gap-1.5 text-xs font-normal"
                      onClick={() => addVariable(v.token, v.label)}
                      disabled={!backgroundUrl}
                    >
                      <Plus className="size-3 shrink-0 text-[#2B468B]" />
                      <span className="truncate">{v.label}</span>
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 border-t pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 justify-start gap-1.5 text-xs"
                  onClick={addQrCode}
                  disabled={!backgroundUrl}
                >
                  <QrCode className="size-3.5 text-[#2B468B]" />
                  QR Code Verifikasi
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 justify-start gap-1.5 text-xs"
                  onClick={addFreeText}
                  disabled={!backgroundUrl}
                >
                  <Type className="size-3.5 text-[#2B468B]" />
                  + Teks Bebas / Kustom
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Inspector Properti */}
          <Card className="bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Inspector Properti</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Klik elemen teks atau QR Code di kanvas untuk mengubah font,
                warna, ukuran, atau posisinya.
              </p>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 border-b pb-2">
                  <span className="truncate font-bold text-[#2B468B]">
                    {selected.label}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Naikkan Layer"
                      onClick={() => moveLayer("forward")}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Turunkan Layer"
                      onClick={() => moveLayer("backward")}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      title="Duplikasi Layer"
                      onClick={duplicateSelected}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-destructive hover:bg-destructive/10"
                      title="Hapus Layer"
                      onClick={deleteSelected}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {selected.type === "text" ? (
                  <>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Isi Teks / Variabel</Label>
                      <Input
                        value={selected.content}
                        onChange={(e) =>
                          updateElement(selected.id, { content: e.target.value })
                        }
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px]">Font Family</Label>
                      <select
                        value={selected.fontFamily}
                        onChange={(e) =>
                          updateElement(selected.id, {
                            fontFamily: e.target.value,
                          })
                        }
                        className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs outline-none"
                      >
                        {CERTIFICATE_GOOGLE_FONTS.map((font) => (
                          <option key={font} value={font}>
                            {font}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Ukuran (px)</Label>
                        <Input
                          type="number"
                          min="8"
                          max="300"
                          value={selected.fontSize}
                          onChange={(e) =>
                            updateElement(selected.id, {
                              fontSize: Number(e.target.value) || 24,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">Lebar Box (%)</Label>
                        <Input
                          type="number"
                          min="5"
                          max="95"
                          value={selected.maxWidthPct}
                          onChange={(e) =>
                            updateElement(selected.id, {
                              maxWidthPct: Math.min(
                                95,
                                Math.max(5, Number(e.target.value) || 60)
                              ),
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>

                    {/* Style toggles */}
                    <div className="flex flex-wrap gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant={selected.bold ? "default" : "outline"}
                        className="size-8"
                        onClick={() =>
                          updateElement(selected.id, { bold: !selected.bold })
                        }
                      >
                        <Bold className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant={selected.italic ? "default" : "outline"}
                        className="size-8"
                        onClick={() =>
                          updateElement(selected.id, { italic: !selected.italic })
                        }
                      >
                        <Italic className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant={selected.underline ? "default" : "outline"}
                        className="size-8"
                        onClick={() =>
                          updateElement(selected.id, {
                            underline: !selected.underline,
                          })
                        }
                      >
                        <Underline className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={selected.uppercase ? "default" : "outline"}
                        className="h-8 px-2 text-[11px] font-bold"
                        onClick={() =>
                          updateElement(selected.id, {
                            uppercase: !selected.uppercase,
                          })
                        }
                      >
                        AA
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={selected.shadow ? "default" : "outline"}
                        className="h-8 px-2 text-[11px]"
                        onClick={() =>
                          updateElement(selected.id, { shadow: !selected.shadow })
                        }
                      >
                        Shadow
                      </Button>
                    </div>

                    {/* Alignment */}
                    <div className="flex gap-1">
                      {(
                        [
                          { val: "left", icon: AlignLeft },
                          { val: "center", icon: AlignCenter },
                          { val: "right", icon: AlignRight },
                        ] as const
                      ).map(({ val, icon: Icon }) => (
                        <Button
                          key={val}
                          type="button"
                          size="sm"
                          variant={
                            selected.textAlign === val ? "default" : "outline"
                          }
                          className="h-8 flex-1"
                          onClick={() =>
                            updateElement(selected.id, { textAlign: val })
                          }
                        >
                          <Icon className="size-3.5" />
                        </Button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Spasi Huruf</Label>
                        <Input
                          type="number"
                          step="0.5"
                          value={selected.letterSpacing}
                          onChange={(e) =>
                            updateElement(selected.id, {
                              letterSpacing: Number(e.target.value) || 0,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">Line Height</Label>
                        <Input
                          type="number"
                          step="0.05"
                          min="0.8"
                          max="3"
                          value={selected.lineHeight}
                          onChange={(e) =>
                            updateElement(selected.id, {
                              lineHeight: Number(e.target.value) || 1.2,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1">
                    <Label className="text-[11px]">Ukuran QR (% lebar)</Label>
                    <Input
                      type="number"
                      min="4"
                      max="35"
                      value={selected.maxWidthPct}
                      onChange={(e) =>
                        updateElement(selected.id, {
                          maxWidthPct: Math.min(
                            35,
                            Math.max(4, Number(e.target.value) || 10)
                          ),
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                )}

                {/* Color + Opacity */}
                <div className="grid grid-cols-[1fr_70px] gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Warna</Label>
                    <div className="flex gap-1.5">
                      <input
                        type="color"
                        value={selected.color}
                        onChange={(e) =>
                          updateElement(selected.id, { color: e.target.value })
                        }
                        className="h-8 w-10 cursor-pointer rounded border p-0.5"
                      />
                      <Input
                        value={selected.color}
                        onChange={(e) =>
                          updateElement(selected.id, { color: e.target.value })
                        }
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Opacity</Label>
                    <Input
                      type="number"
                      step="0.05"
                      min="0.05"
                      max="1"
                      value={selected.opacity}
                      onChange={(e) =>
                        updateElement(selected.id, {
                          opacity: Math.min(
                            1,
                            Math.max(0.05, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                {/* Position readout */}
                <div className="grid grid-cols-2 gap-2 border-t pt-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Posisi X (%)</Label>
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={selected.xPct}
                      onChange={(e) =>
                        updateElement(selected.id, {
                          xPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Posisi Y (%)</Label>
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={selected.yPct}
                      onChange={(e) =>
                        updateElement(selected.id, {
                          yPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  );
}
