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

const FALLBACK_MODULES: CatalogModule[] = [
  {
    id: "rubric",
    slug: "rubric",
    name: "Rubrik & Bobot",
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
    price: 50000,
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
    title: "Modular ala Odoo",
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
                  Buat Event · Mulai Rp50.000
                  <ArrowRight className="size-4" />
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
        © {new Date().getFullYear()} PointKu — Platform Penilaian Lomba Modular.
      </footer>
    </main>
  );
}
