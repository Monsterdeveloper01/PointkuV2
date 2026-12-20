export type CertificateTargetType = "WINNERS" | "PARTICIPANTS" | "ALL";

export type CertificateElementType = "text" | "qrcode";

export type CertificateTextAlign = "left" | "center" | "right";

export interface CertificateElement {
  id: string;
  type: CertificateElementType;
  label: string;
  content: string; // e.g. "{{nama_peserta}}" or static text or custom "{{pembina}}"
  xPct: number; // 0..100 horizontal anchor relative to canvasWidth
  yPct: number; // 0..100 vertical anchor relative to canvasHeight
  maxWidthPct: number; // 5..95 max wrap width (for text) or square size % of width (for qrcode)
  fontFamily: string;
  fontSize: number; // in px relative to canvasWidth/canvasHeight space (e.g. 1920x1357)
  bold: boolean;
  italic: boolean;
  underline: boolean;
  uppercase: boolean;
  color: string;
  textAlign: CertificateTextAlign;
  letterSpacing: number; // px
  lineHeight: number; // multiplier e.g. 1.2
  opacity: number; // 0..1
  shadow: boolean;
}

export interface CertificateVariableDef {
  token: string;
  label: string;
  sample: string;
}

export const CERTIFICATE_VARIABLES: CertificateVariableDef[] = [
  { token: "{{nama_peserta}}", label: "Nama Peserta / Tim", sample: "SMAN 1 Nusantara" },
  { token: "{{kode_peserta}}", label: "Kode / No. Tampil", sample: "P-001" },
  { token: "{{asal_instansi}}", label: "Asal Sekolah / Instansi", sample: "SMAN 1 Nusantara" },
  { token: "{{jenjang}}", label: "Jenjang / Divisi", sample: "SMA/SMK" },
  { token: "{{gelar_juara}}", label: "Gelar Juara", sample: "Juara Utama 1" },
  { token: "{{nama_event}}", label: "Nama Event", sample: "LKBB PointKu 2026" },
  { token: "{{tanggal_event}}", label: "Tanggal Event", sample: "20 Desember 2026" },
  { token: "{{kode_sertifikat}}", label: "Kode Sertifikat", sample: "PK-XXXX-YYYY" },
];

export const CERTIFICATE_GOOGLE_FONTS = [
  "Poppins",
  "Montserrat",
  "Playfair Display",
  "Great Vibes",
  "Cinzel",
  "Roboto",
  "Lora",
] as const;

export const CERTIFICATE_GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Great+Vibes&family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Montserrat:ital,wght@0,400;0,700;1,400;1,700&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Poppins:ital,wght@0,400;0,700;1,400;1,700&family=Roboto:ital,wght@0,400;0,700;1,400;1,700&display=swap";

export interface CertificateRecipient {
  key: string;
  participantId: string;
  participantCode: string;
  participantName: string;
  categoryId: string;
  categoryName: string;
  awardTitle: string; // "Peserta" or e.g. "Juara Utama 1"
  isWinner: boolean;
  certificateCode: string;
  variables: Record<string, string>;
}

/**
 * Deterministic short code encoded into QR & verified on /verify/[code].
 * Format: PK-<eventPin>-<participantCode>-<tag>
 */
export function buildCertificateCode(
  eventPin: string,
  participantCode: string,
  awardSlug: string
): string {
  const cleanPin = eventPin.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanCode = participantCode
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
  const cleanTag = awardSlug
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 10) || "PSR";
  return `PK-${cleanPin}-${cleanCode}-${cleanTag}`;
}

export function extractCustomTokens(elements: readonly CertificateElement[]): string[] {
  const builtIn = new Set(CERTIFICATE_VARIABLES.map((v) => v.token));
  const found = new Set<string>();
  const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;

  for (const el of elements) {
    if (el.type !== "text") continue;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(el.content)) !== null) {
      const token = match[0];
      if (!builtIn.has(token)) {
        found.add(token);
      }
    }
  }
  return Array.from(found);
}

export function parseCertificateElements(raw: unknown): CertificateElement[] {
  if (!Array.isArray(raw)) return [];
  const out: CertificateElement[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const type: CertificateElementType = r.type === "qrcode" ? "qrcode" : "text";
    out.push({
      id: typeof r.id === "string" && r.id ? r.id : `el-${out.length + 1}`,
      type,
      label: typeof r.label === "string" ? r.label : type === "qrcode" ? "QR Verifikasi" : "Teks",
      content: typeof r.content === "string" ? r.content : "",
      xPct: typeof r.xPct === "number" && Number.isFinite(r.xPct) ? Math.min(100, Math.max(0, r.xPct)) : 50,
      yPct: typeof r.yPct === "number" && Number.isFinite(r.yPct) ? Math.min(100, Math.max(0, r.yPct)) : 50,
      maxWidthPct:
        typeof r.maxWidthPct === "number" && Number.isFinite(r.maxWidthPct)
          ? Math.min(95, Math.max(4, r.maxWidthPct))
          : type === "qrcode"
            ? 10
            : 60,
      fontFamily: typeof r.fontFamily === "string" && r.fontFamily ? r.fontFamily : "Poppins",
      fontSize: typeof r.fontSize === "number" && Number.isFinite(r.fontSize) ? Math.max(8, Math.min(300, r.fontSize)) : 48,
      bold: Boolean(r.bold),
      italic: Boolean(r.italic),
      underline: Boolean(r.underline),
      uppercase: Boolean(r.uppercase),
      color: typeof r.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(r.color) ? r.color : "#1F2937",
      textAlign: r.textAlign === "left" || r.textAlign === "right" ? r.textAlign : "center",
      letterSpacing: typeof r.letterSpacing === "number" && Number.isFinite(r.letterSpacing) ? r.letterSpacing : 0,
      lineHeight: typeof r.lineHeight === "number" && Number.isFinite(r.lineHeight) ? Math.max(0.8, Math.min(3, r.lineHeight)) : 1.25,
      opacity: typeof r.opacity === "number" && Number.isFinite(r.opacity) ? Math.max(0.05, Math.min(1, r.opacity)) : 1,
      shadow: Boolean(r.shadow),
    });
  }
  return out;
}

export function resolveElementText(
  content: string,
  variables: Record<string, string>,
  customValues: Record<string, string> = {}
): string {
  return content.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (full) => {
    if (customValues[full] !== undefined && customValues[full] !== "") {
      return customValues[full];
    }
    if (variables[full] !== undefined) {
      return variables[full];
    }
    return full;
  });
}

export function createDefaultTextElement(
  content: string,
  label: string,
  yPct = 50
): CertificateElement {
  return {
    id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "text",
    label,
    content,
    xPct: 50,
    yPct,
    maxWidthPct: 68,
    fontFamily: content === "{{nama_peserta}}" ? "Playfair Display" : "Poppins",
    fontSize: content === "{{nama_peserta}}" ? 74 : 40,
    bold: content === "{{nama_peserta}}" || content === "{{gelar_juara}}",
    italic: false,
    underline: false,
    uppercase: content === "{{gelar_juara}}",
    color: content === "{{gelar_juara}}" ? "#2B468B" : "#1F2937",
    textAlign: "center",
    letterSpacing: 0,
    lineHeight: 1.2,
    opacity: 1,
    shadow: false,
  };
}

export function createDefaultQrElement(): CertificateElement {
  return {
    id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "qrcode",
    label: "QR Code Verifikasi",
    content: "https://pointku.my.id/verify/{{kode_sertifikat}}",
    xPct: 88,
    yPct: 83,
    maxWidthPct: 10,
    fontFamily: "Poppins",
    fontSize: 16,
    bold: false,
    italic: false,
    underline: false,
    uppercase: false,
    color: "#111827",
    textAlign: "center",
    letterSpacing: 0,
    lineHeight: 1.2,
    opacity: 1,
    shadow: false,
  };
}

export function sanitizeZipFilename(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s_-]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60) || "sertifikat";
}
