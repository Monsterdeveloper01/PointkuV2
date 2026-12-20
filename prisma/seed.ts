import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL belum diatur. Salin .env.example ke .env dan isi kredensial PostgreSQL Anda."
  );
}

const schema = (() => {
  try {
    return new URL(connectionString).searchParams.get("schema") ?? undefined;
  } catch {
    return undefined;
  }
})();

const adapter = new PrismaPg(
  { connectionString },
  schema ? { schema } : undefined
);
const prisma = new PrismaClient({ adapter });

const initialModules = [
  {
    slug: "rubric",
    name: "Rubrik & Bobot",
    summary:
      "Penilaian bertingkat per jenjang dengan dukungan skala angka dan predikat tombol.",
    description:
      "Atur Kriteria Utama (Section) dan Sub-Kriteria berbeda untuk setiap jenjang (SD, SMP, SMA/SMK, Umum). Setiap sub-kriteria bisa menggunakan pengali nilai atau bobot persen yang dihitung otomatis oleh sistem.",
    features: [
      "Rubrik terpisah per jenjang / divisi dengan fitur salin cepat antar jenjang",
      "Mode perhitungan Pengali Nilai (Multiplier) atau Bobot Persen (wajib 100%)",
      "Tipe nilai RANGE (min–max dengan slider) & TIERED (tombol predikat ramah jempol)",
      "Kalkulasi otomatis skor total juri di sisi server agar bebas salah hitung",
      "Sudah termasuk Export Berita Acara (PDF) & Rekap CSV Excel gratis",
    ],
    icon: "clipboard-check",
    color: "#2B468B",
    useCase: "Lomba Paskibra/LKBB, Karya Tulis Ilmiah, Debat, Tari & Paduan Suara",
    price: 50000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "leaderboard",
    name: "Live Leaderboard",
    summary:
      "Papan peringkat terpisah per jenjang dengan rincian nilai dari setiap juri.",
    description:
      "Rekap seluruh nilai masuk dari semua juri secara instan dan urutkan peringkat peserta dari tertinggi ke terendah. Peringkat antar jenjang dipisahkan otomatis sehingga tidak pernah tercampur.",
    features: [
      "Tab filter wajib per Jenjang / Divisi (SD, SMP, SMA/SMK, Umum)",
      "Rata-rata skor berbobot otomatis dari seluruh juri yang sudah menilai",
      "Transparansi penuh: tampilkan rincian skor masing-masing juri di setiap baris",
      "Mode Proyektor fullscreen kontras tinggi untuk layar panggung / LED",
      "Auto-Refresh Otomatis (berhenti saat tab tidak aktif agar hemat database)",
    ],
    icon: "trophy",
    color: "#D6000D",
    useCase: "Pengumuman juara real-time di panggung utama, layar LED, atau link publik",
    price: 5000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "bracket",
    name: "Bagan & Bracket Turnamen",
    summary:
      "Bagan sistem gugur otomatis (BYE pintar), input skor wasit, dan auto-maju pemenang.",
    description:
      "Generate bagan turnamen sistem gugur langsung dari daftar peserta per jenjang (acak atau urut kode). Jumlah peserta bukan pangkat 2 otomatis mendapatkan BYE dan langsung lolos ke babak berikutnya.",
    features: [
      "Generate bagan sistem gugur per jenjang (opsi Acak atau Urut Kode)",
      "Penanganan otomatis BYE untuk jumlah peserta bukan pangkat 2 (mis. 5, 6, 10 tim)",
      "Wasit/juri input skor langsung dari HP dengan tombol besar + / -",
      "Pemenang otomatis maju ke pertandingan babak selanjutnya di bagan publik",
      "Sudah termasuk Export Berita Acara (PDF) & Rekap CSV hasil pertandingan",
    ],
    icon: "git-fork",
    color: "#0F766E",
    useCase: "Turnamen Futsal, Basket, Badminton, Esports, Debat, & Lomba 17-an",
    price: 10000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "timer-penalty",
    name: "Timer & Penalti",
    summary:
      "Stopwatch tampil peserta dengan pengurangan poin otomatis saat lewat waktu.",
    description:
      "Catat durasi tampil setiap tim langsung dari meja panitia atau juri waktu. Terapkan aturan penalti otomatis untuk keterlambatan, batas garis lapangan, atau pelanggaran kostum yang langsung memotong skor akhir.",
    features: [
      "Stopwatch digital per peserta yang tersinkron dengan nomor urut tampil",
      "Aturan penalti fleksibel (pengurangan poin per detik/menit atau tetap)",
      "Log pelanggaran dengan catatan juri waktu untuk bukti transparansi",
      "Otomatis mengurangi skor akhir pada rekap Leaderboard",
    ],
    icon: "timer",
    color: "#1E293B",
    useCase: "Lomba LKBB, Tari Kreasi, Speech Contest, Pitching Startup",
    price: 10000,
    isActive: true,
    comingSoon: true,
  },
  {
    slug: "certificate",
    name: "E-Sertifikat Otomatis",
    summary:
      "Editor sertifikat drag & drop, QR verifikasi keaslian, dan unduh massal PDF/PNG/ZIP.",
    description:
      "Upload desain sertifikat panitia sendiri, atur posisi nama, gelar juara, kode verifikasi, dan QR Code langsung di mini-editor WYSIWYG. Tarik data pemenang otomatis dari AwardRule & Bracket, lalu unduh satuan atau massal (.ZIP) tanpa membebani server.",
    features: [
      "Mini-editor drag & drop ala Photoshop dengan garis bantu rata tengah",
      "Variabel otomatis ({{nama_peserta}}, {{gelar_juara}}, {{jenjang}}, QR Verifikasi)",
      "Auto-pull pemenang Rubrik (AwardRule), Bracket, maupun seluruh Peserta",
      "Download satuan PDF/PNG resolusi tinggi atau massal sekaligus dalam arsip .ZIP",
      "Halaman verifikasi keaslian publik saat QR Code di-scan",
    ],
    icon: "award",
    color: "#2563EB",
    useCase: "Event sekolah, Paskibra/LKBB, kampus, komunitas, dan kejuaraan nasional",
    price: 15000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "certificates",
    name: "Sertifikat Otomatis",
    summary:
      "Digantikan oleh modul E-Sertifikat Otomatis (Rp15.000).",
    description:
      "Modul placeholder lama — gunakan modul aktif E-Sertifikat Otomatis (slug: certificate).",
    features: [],
    icon: "award",
    color: "#2563EB",
    useCase: "Event sekolah, kampus, komunitas daerah, dan kejuaraan nasional",
    price: 15000,
    isActive: false,
    comingSoon: true,
  },
];

async function main() {
  console.log("Memulai seeding katalog modul Pointku...");

  for (const mod of initialModules) {
    const result = await prisma.module.upsert({
      where: { slug: mod.slug },
      update: {
        name: mod.name,
        summary: mod.summary,
        description: mod.description,
        features: mod.features,
        icon: mod.icon,
        color: mod.color,
        useCase: mod.useCase,
        price: mod.price,
        isActive: mod.isActive,
        comingSoon: mod.comingSoon,
      },
      create: mod,
    });
    console.log(
      `- [${result.slug}] ${result.name} (Rp${result.price.toLocaleString("id-ID")})${result.comingSoon ? " [Coming Soon]" : ""}`
    );
  }

  console.log("Seeding selesai.");
}

main()
  .catch((error) => {
    console.error("Gagal melakukan seeding:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
