"use client";

import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import {
  resolveElementText,
  type CertificateElement,
} from "./types";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar template: ${url}`));
    img.src = url;
  });
}

function measureSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  if (!letterSpacing || text.length <= 1) {
    return ctx.measureText(text).width;
  }
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    width += ctx.measureText(text[i]).width;
    if (i < text.length - 1) width += letterSpacing;
  }
  return width;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: CanvasTextAlign
): number {
  const totalWidth = measureSpacedText(ctx, text, letterSpacing);
  let drawX = x;
  if (align === "center") drawX = x - totalWidth / 2;
  else if (align === "right") drawX = x - totalWidth;

  if (!letterSpacing || text.length <= 1) {
    ctx.textAlign = "left";
    ctx.fillText(text, drawX, y);
    return totalWidth;
  }

  ctx.textAlign = "left";
  let cursor = drawX;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + letterSpacing;
  }
  return totalWidth;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacing: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (measureSpacedText(ctx, candidate, letterSpacing) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines;
}

/**
 * Renders one certificate onto an offscreen HTML5 Canvas at native template resolution.
 */
export async function renderCertificateToCanvas({
  backgroundUrl,
  canvasWidth,
  canvasHeight,
  elements,
  variables,
  customValues = {},
  preloadedBg,
}: {
  backgroundUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  elements: readonly CertificateElement[];
  variables: Record<string, string>;
  customValues?: Record<string, string>;
  preloadedBg?: HTMLImageElement;
}): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if a remote font fails
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context tidak tersedia.");
  }

  const bg = preloadedBg ?? (await loadImage(backgroundUrl));
  ctx.drawImage(bg, 0, 0, canvasWidth, canvasHeight);

  for (const el of elements) {
    const anchorX = (el.xPct / 100) * canvasWidth;
    const anchorY = (el.yPct / 100) * canvasHeight;

    ctx.save();
    ctx.globalAlpha = el.opacity;

    if (el.type === "qrcode") {
      const qrSize = Math.max(48, (el.maxWidthPct / 100) * canvasWidth);
      const targetUrl = resolveElementText(el.content, variables, customValues);
      const qrDataUrl = await QRCode.toDataURL(targetUrl, {
        width: Math.round(qrSize * 2),
        margin: 1,
        color: {
          dark: el.color || "#111827",
          light: "#FFFFFF",
        },
      });
      const qrImg = await loadImage(qrDataUrl);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(anchorX - qrSize / 2, anchorY - qrSize / 2, qrSize, qrSize);
      ctx.drawImage(qrImg, anchorX - qrSize / 2, anchorY - qrSize / 2, qrSize, qrSize);
      ctx.restore();
      continue;
    }

    const rawText = resolveElementText(el.content, variables, customValues);
    const finalText = el.uppercase ? rawText.toUpperCase() : rawText;

    const fontStyle = el.italic ? "italic" : "normal";
    const fontWeight = el.bold ? "700" : "400";
    ctx.font = `${fontStyle} ${fontWeight} ${el.fontSize}px "${el.fontFamily}", sans-serif`;
    ctx.fillStyle = el.color;
    ctx.textBaseline = "middle";

    if (el.shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.28)";
      ctx.shadowBlur = Math.max(2, el.fontSize * 0.1);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(1, el.fontSize * 0.04);
    }

    const maxWidth = (el.maxWidthPct / 100) * canvasWidth;
    const lines = wrapTextLines(ctx, finalText, maxWidth, el.letterSpacing);
    const linePx = el.fontSize * el.lineHeight;
    const totalHeight = linePx * lines.length;
    const startY = anchorY - totalHeight / 2 + linePx / 2;

    for (let i = 0; i < lines.length; i++) {
      const lineY = startY + i * linePx;
      const lineW = drawSpacedText(
        ctx,
        lines[i],
        anchorX,
        lineY,
        el.letterSpacing,
        el.textAlign
      );

      if (el.underline && lines[i].trim()) {
        let uX = anchorX;
        if (el.textAlign === "center") uX = anchorX - lineW / 2;
        else if (el.textAlign === "right") uX = anchorX - lineW;
        ctx.fillRect(
          uX,
          lineY + el.fontSize * 0.44,
          lineW,
          Math.max(1.5, el.fontSize * 0.055)
        );
      }
    }

    ctx.restore();
  }

  return canvas;
}

export async function renderCertificatePngBlob(
  options: Parameters<typeof renderCertificateToCanvas>[0]
): Promise<Blob> {
  const canvas = await renderCertificateToCanvas(options);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal mengonversi canvas ke PNG."));
      },
      "image/png",
      1
    );
  });
}

export async function renderCertificatePdfBlob(
  options: Parameters<typeof renderCertificateToCanvas>[0]
): Promise<Blob> {
  const canvas = await renderCertificateToCanvas(options);
  const { canvasWidth, canvasHeight } = options;
  const orientation = canvasWidth >= canvasHeight ? "landscape" : "portrait";

  const pdf = new jsPDF({
    orientation,
    unit: "px",
    format: [canvasWidth, canvasHeight],
    hotfixes: ["px_scaling"],
  });

  const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
  pdf.addImage(dataUrl, "JPEG", 0, 0, canvasWidth, canvasHeight);
  return pdf.output("blob");
}

export { loadImage as preloadCertificateBackground };
