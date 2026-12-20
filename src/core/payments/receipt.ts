const SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function terbilangRaw(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num < 12) return SATUAN[num];
  if (num < 20) return `${terbilangRaw(num - 10)} belas`;
  if (num < 100) {
    return `${terbilangRaw(Math.floor(num / 10))} puluh ${terbilangRaw(num % 10)}`.trim();
  }
  if (num < 200) return `seratus ${terbilangRaw(num - 100)}`.trim();
  if (num < 1000) {
    return `${terbilangRaw(Math.floor(num / 100))} ratus ${terbilangRaw(num % 100)}`.trim();
  }
  if (num < 2000) return `seribu ${terbilangRaw(num - 1000)}`.trim();
  if (num < 1_000_000) {
    return `${terbilangRaw(Math.floor(num / 1000))} ribu ${terbilangRaw(num % 1000)}`.trim();
  }
  if (num < 1_000_000_000) {
    return `${terbilangRaw(Math.floor(num / 1_000_000))} juta ${terbilangRaw(num % 1_000_000)}`.trim();
  }
  return String(num);
}

/** Converts an integer IDR amount to clean Indonesian words (e.g. "Lima puluh ribu rupiah"). */
export function terbilangRupiah(amount: number): string {
  const safe = Math.max(0, Math.floor(amount));
  if (safe === 0) return "Nol rupiah";
  const words = terbilangRaw(safe).replace(/\s+/g, " ").trim();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} rupiah`;
}

export function formatReceiptNumber(
  id: string,
  date: Date | null | undefined,
  kind: "EVENT" | "ADDON"
): string {
  const year = (date ?? new Date()).getFullYear();
  const suffix = id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
  const prefix = kind === "ADDON" ? "ADD" : "EVT";
  return `KWT/PK/${prefix}/${year}/${suffix}`;
}
