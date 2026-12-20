import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Smartphone,
  Trophy,
} from "lucide-react";
import { ModuleCatalogGrid } from "@/components/modules/module-catalog-grid";
import {
  ModuleIcon,
  normalizeModuleFeatures,
  type CatalogModule,
} from "@/components/modules/module-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const HOME_FAQS = [
  {
    question: "Bagaimana cara menilai lomba Paskibra atau LKBB di Pointku?",
    answer:
      "Buat jenjang (SD, SMP, SMA/SMK, atau Umum), susun Kriteria Utama dan Sub-Kriteria di modul Rubrik & Bobot, lalu bagikan Kode PIN 6 karakter agar juri menilai langsung dari HP.",
  },
  {
    question: "Apakah juri bisa dibagi khusus per kriteria penilaian?",
    answer:
      "Ya, di menu Master Juri panitia dapat menugaskan setiap juri ke jenjang dan Kriteria Utama tertentu saja. Nilai antar juri otomatis digabung dan dirata-rata per sub-kriteria tanpa saling menimpa.",
  },
  {
    question: "Bagaimana pencatatan pengurangan nilai atau penalti agar tidak terbagi rata-rata?",
    answer:
      "Pointku menyimpan data penalti secara terpisah dari tabel nilai juri melalui menu Penalti / Pengurangan. Nilai akhir peserta otomatis dihitung dari Nilai Murni dikurangi total potongan penalti.",
  },
  {
    question: "Apakah Berita Acara resmi dan rekap Excel bisa dicetak otomatis?",
    answer:
      "Setiap event sudah mendapatkan fitur cetak Berita Acara ukuran A4 lengkap dengan kolom tanda tangan Dewan Juri serta export rekap Excel (.xlsx) dan CSV tanpa biaya tambahan.",
  },
  {
    question: "Bagaimana cara kerja Live Leaderboard dan Mode Proyektor?",
    answer:
      "Penonton cukup membuka halaman Live Leaderboard untuk memantau peringkat yang diperbarui otomatis setiap 12 detik. Panitia bisa membuka/menutup akses publik dan mengaktifkan Mode Proyektor 16:9 untuk layar panggung.",
  },
  {
    question: "Bagaimana cara menggunakan fitur Bagan & Bracket sistem gugur?",
    answer:
      "Aktifkan add-on Bagan & Bracket Turnamen (Rp10.000/event) lalu atur format jenjang ke Bracket. Panitia bisa menyusun bagan dengan Drag & Drop, mengisi skor langsung atau lewat Wasit Bracket, dan pemenang otomatis melaju hingga Final.",
  },
] as const;

const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Pointku",
  url: "https://pointku.my.id",
  operatingSystem: "Web",
  applicationCategory: "BusinessApplication",
  areaServed: "ID",
  inLanguage: "id-ID",
  description:
    "Platform penilaian lomba modular berbasis web untuk Paskibra/LKBB, sekolah, dan turnamen sistem gugur dengan rubrik kustom, penalti terpisah, Live Leaderboard proyektor, dan Berita Acara A4 otomatis.",
  offers: [
    {
      "@type": "Offer",
      name: "Modul Inti Penjurian (termasuk Penalti, Juara & Berita Acara Core)",
      price: "35000",
      priceCurrency: "IDR",
    },
    {
      "@type": "Offer",
      name: "Add-on Live Leaderboard & Mode Proyektor",
      price: "5000",
      priceCurrency: "IDR",
    },
    {
      "@type": "Offer",
      name: "Add-on Bagan & Bracket Turnamen",
      price: "10000",
      priceCurrency: "IDR",
    },
  ],
};

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

const FALLBACK_MODULES: CatalogModule[] = [
  {
    id: "rubric",
    slug: "rubric",
    name: "Modul Inti Penjurian",
    summary:
      "Penilaian bertingkat per jenjang dengan dukungan skala angka dan predikat tombol.",
    description:
      "Atur Kriteria Utama dan Sub-Kriteria berbeda untuk setiap jenjang dengan mode pengali atau bobot persen.",
    features: [
      "Rubrik terpisah per jenjang / divisi",
      "Mode pengali nilai atau bobot persen (100%)",
      "Tipe nilai RANGE & TIERED ramah jempol",
    ],
    icon: "clipboard-check",
    color: "#2B468B",
    useCase: "Paskibra/LKBB, Karya Tulis Ilmiah, Debat, Tari",
    price: 35000,
    comingSoon: false,
  },
  {
    id: "leaderboard",
    slug: "leaderboard",
    name: "Live Leaderboard",
    summary:
      "Papan peringkat terpisah per jenjang dengan rincian nilai dari setiap juri.",
    description:
      "Rekap skor berbobot dari seluruh juri secara otomatis dan urutkan peringkat per jenjang.",
    features: [
      "Filter wajib per Jenjang / Divisi",
      "Rata-rata skor lintas juri otomatis",
      "Rincian nilai per juri transparan",
    ],
    icon: "trophy",
    color: "#D6000D",
    useCase: "Pengumuman juara real-time di panggung utama",
    price: 5000,
    comingSoon: false,
  },
];

const FEATURES = [
  {
    icon: Layers,
    title: "Modular & Fleksibel",
    description:
      "Aktifkan hanya fitur yang dibutuhkan event Anda. Tidak ada biaya paket bulanan yang mubazir.",
  },
  {
    icon: Smartphone,
    title: "Mobile-First untuk Juri",
    description:
      "Tombol predikat ramah jempol dan slider cepat dirancang agar nyaman dipakai juri langsung dari HP.",
  },
  {
    icon: ShieldCheck,
    title: "Akses Terkontrol & Transparan",
    description:
      "Panitia login aman untuk kelola event, juri cukup pakai PIN & nama terdaftar di Master Juri.",
  },
];

export default async function HomePage() {
  let modules: CatalogModule[] = FALLBACK_MODULES;

  try {
    const dbModules = await prisma.module.findMany({
      where: { isActive: true },
      orderBy: [{ comingSoon: "asc" }, { price: "desc" }],
    });

    if (dbModules.length > 0) {
      modules = dbModules.map((m) => ({
        id: m.id,
        slug: m.slug,
        name: m.name,
        summary: m.summary,
        description: m.description,
        features: normalizeModuleFeatures(m.features),
        icon: m.icon,
        color: m.color,
        useCase: m.useCase,
        price: m.price,
        comingSoon: m.comingSoon,
      }));
    }
  } catch (error) {
    console.error("HomePage modules fetch skipped:", error);
  }

  const activeModules = modules.filter((m) => !m.comingSoon);
  const bundlePrice = calculateCartTotal(activeModules);

  return (
    <main className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      {/* Hero */}
      <section className="border-b bg-[#F8FAFC]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge
              variant="outline"
              className="border-primary/25 bg-white px-3 py-1 text-xs font-medium text-primary"
            >
              Platform Penilaian Lomba Modular · Pay-per-event
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
              Semua alat penilaian lomba Anda dalam satu{" "}
              <span className="text-primary">ekosistem modular</span>.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Rakit sistem penjurian sesuai kebutuhan event — dari Paskibra/LKBB
              hingga olimpiade. Bayar per event, juri langsung menilai tanpa
              ribet bikin akun.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="gap-2 bg-primary px-6 text-primary-foreground shadow-sm transition-transform duration-150 hover:bg-primary/90 active:scale-[0.97]"
              >
                <Link href="/register">
                  Buat Event · Mulai Rp35.000
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="gap-2 border-[#2B468B]/30 bg-white text-[#2B468B] hover:bg-[#EEF2FA]"
              >
                <Link href="/demo">
                  Coba Demo
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="gap-2 border-[#D6000D]/35 bg-white text-[#D6000D] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
              >
                <Link href="/leaderboard">
                  <Trophy className="size-4" />
                  Live Leaderboard
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-[#2B468B]" />
                Multi-jenjang terpisah
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-[#2B468B]" />
                Rubrik bertingkat &amp; predikat
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-[#2B468B]" />
                Tanpa langganan bulanan
              </span>
            </div>
          </div>

          {/* Visual preview grid of modules ala Odoo */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border bg-white p-6 shadow-sm">
              <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Preview Aplikasi PointKu
              </p>
              <div className="grid grid-cols-2 gap-4">
                {modules.slice(0, 4).map((mod) => (
                  <div
                    key={mod.id}
                    className="flex flex-col items-center rounded-2xl border bg-[#F8FAFC] p-4 text-center"
                  >
                    <div
                      className="flex size-12 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: mod.color || "#2B468B" }}
                    >
                      <ModuleIcon name={mod.icon} className="size-6" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      {mod.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {mod.comingSoon
                        ? "Segera Hadir"
                        : formatRupiah(mod.price)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Dirancang untuk lomba sungguhan
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Bukan sekadar formulir nilai biasa. PointKu memisahkan jenjang,
            mengunci akses juri, dan menghitung skor akhir secara akurat.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border bg-[#F8FAFC] p-6"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-foreground">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ekosistem Modul */}
      <section
        id="modul"
        className="border-y bg-[#F8FAFC] px-4 py-16 sm:px-6"
      >
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ekosistem Modul PointKu
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Klik <strong>Selengkapnya</strong> pada kartu modul untuk
                melihat cara kerja dan contoh penggunaannya.
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="self-start sm:self-auto"
            >
              <Link href="/register">Rakit Event Anda</Link>
            </Button>
          </div>

          <ModuleCatalogGrid modules={modules} mode="showcase" />
        </div>
      </section>

      {/* Harga */}
      {/* FAQ */}
      <section id="faq" className="border-t bg-[#F8FAFC] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="space-y-2 text-center">
            <Badge
              variant="outline"
              className="border-[#2B468B]/25 bg-white text-[#2B468B]"
            >
              FAQ
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight text-[#2B2F36] sm:text-3xl">
              Pertanyaan yang Sering Ditanyakan Panitia
            </h2>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
              Jawaban singkat seputar penilaian Paskibra/LKBB, pembagian juri,
              penalti, Live Leaderboard, dan Bracket turnamen.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {HOME_FAQS.map((faq) => (
              <article
                key={faq.question}
                className="rounded-2xl border bg-white p-5 shadow-xs"
              >
                <h3 className="text-sm font-bold leading-snug text-[#2B2F36]">
                  {faq.question}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="harga" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border bg-white p-8 text-center shadow-sm sm:p-12">
          <Badge
            variant="outline"
            className="border-[#D6000D]/30 bg-[#FEF2F2] text-[#B91C1C]"
          >
            Pay-per-event
          </Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            Bayar hanya saat Anda mengadakan lomba
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground sm:text-base">
            Mulai buat akun panitia secara gratis. Total biaya untuk seluruh
            modul aktif saat ini hanya{" "}
            <strong className="text-foreground">
              {formatRupiah(bundlePrice)}
            </strong>{" "}
            per event (atau pilih satuan sesuai kebutuhan).
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button
              asChild
              size="lg"
              className="gap-2 bg-primary text-primary-foreground transition-transform duration-150 hover:bg-primary/90 active:scale-[0.97]"
            >
              <Link href="/register">
                Mulai Sekarang
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">Sudah Punya Akun</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t bg-[#F8FAFC] px-4 py-6 text-center text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
          <span>
            © {new Date().getFullYear()} PointKu — Platform Penilaian Lomba
            Modular.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/demo" className="hover:text-[#2B468B]">
              Live Demo
            </Link>
            <Link href="/panduan" className="hover:text-[#2B468B]">
              Panduan
            </Link>
            <Link href="/kebijakan" className="hover:text-[#2B468B]">
              Kebijakan Privasi &amp; Ketentuan
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
