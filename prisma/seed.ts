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
  {
    slug: "ticketing-qr",
    name: "Tiket Suporter & QR Gate",
    summary:
      "Jual e-ticket suporter dengan QR Code unik dan scan check-in gerbang anti-tiket palsu.",
    description:
      "Atur jenis tiket (Suporter, Umum, VIP/Pembina) lengkap dengan kuota dan harga. Pembeli mendapat e-ticket ber-QR unik (bisa terhubung ke vote Best Supporter), dan panitia gerbang cukup membuka /gate dari HP untuk scan — otomatis menolak tiket yang sudah dipakai.",
    features: [
      "Manajemen jenis tiket (Suporter, Umum, VIP/Pembina), kuota & harga",
      "E-ticket otomatis dengan QR Code unik (opsional vote Best Supporter)",
      "Halaman /gate khusus HP panitia gerbang untuk scan cepat",
      "Proteksi anti-tiket ganda: otomatis menolak QR yang sudah check-in",
    ],
    icon: "ticket",
    color: "#DC2626",
    useCase: "Lomba Paskibra/LKBB, turnamen futsal, basket, dan kompetisi dance",
    price: 20000,
    isActive: true,
    comingSoon: true,
  },
  {
    slug: "participant-report",
    name: "Rapor Peserta & Kotak Protes",
    summary:
      "Rapor nilai resmi privat per tim (PDF) plus jendela klaim/protes digital yang tertib.",
    description:
      "Setiap peserta/tim mendapat PIN atau link privat untuk mengunduh Rapor Nilai Resmi miliknya sendiri (rincian per juri, catatan evaluasi, dan log penalti — tanpa bisa melihat data tim lain). Dilengkapi kotak protes digital berbatas waktu agar sekretariat bebas kerumunan.",
    features: [
      "Link/PIN privat khusus untuk masing-masing peserta atau tim",
      "Rapor PDF siap unduh berisi rincian juri, evaluasi & log penalti",
      "Jendela klaim/protes digital aktif 15–30 menit setelah pengumuman",
      "Seluruh komplain tercatat rapi di dashboard panitia",
    ],
    icon: "file-text",
    color: "#1D4ED8",
    useCase: "Event bergengsi yang mengutamakan transparansi hasil penilaian",
    price: 15000,
    isActive: true,
    comingSoon: true,
  },
  {
    slug: "staging-dp",
    name: "Manajemen DP & Panggilan Arena",
    summary:
      "Koordinasi real-time DP 1, DP 2, DP 3, MC, dan juri tanpa miss lewat HT.",
    description:
      "Pantau alur peserta secara real-time di HP panitia DP, MC, dan layar tunggu: Tampil di Arena → DP 1 (Siap Masuk) → DP 2 (Pemanasan) → DP 3 (Check-in). Saat ditekan 'Masuk Arena', nama & kode peserta otomatis naik paling atas di HP juri dan layar Timer.",
    features: [
      "Status antrean real-time: Check-in → Pemanasan → Siap Masuk → Arena",
      "Sinkron langsung ke layar HP juri, MC, dan layar tunggu peserta",
      "Peserta yang masuk arena otomatis muncul paling atas di form penilaian",
      "Minimalkan keterlambatan jadwal tampil tanpa bergantung HT",
    ],
    icon: "megaphone",
    color: "#D97706",
    useCase: "Lomba Paskibra/LKBB, tari, pidato, dan lomba berbasis urutan tampil",
    price: 10000,
    isActive: true,
    comingSoon: true,
  },
  {
    slug: "sponsor-obs",
    name: "Sponsor & OBS Stream Overlay",
    summary:
      "Slot logo sponsor otomatis & URL overlay transparan siap pakai di OBS / Live YouTube.",
    description:
      "Upload logo sponsor (Platinum, Gold, Silver) dan teks running ticker. Logo otomatis tampil bergantian di Live Leaderboard Proyektor, header E-Sertifikat, dan Rapor Peserta. Tersedia pula URL transparan khusus untuk OBS Studio / Live YouTube.",
    features: [
      "Upload logo sponsor bertingkat (Platinum, Gold, Silver) & running ticker",
      "Tampil otomatis di Proyektor Leaderboard, E-Sertifikat & Rapor Peserta",
      "URL overlay transparan khusus OBS Studio / Live YouTube",
      "Lower-third peserta tampil & skor bracket live untuk siaran streaming",
    ],
    icon: "tv",
    color: "#7C3AED",
    useCase: "Panitia yang ingin menjual paket slot sponsor digital ke brand/partner",
    price: 15000,
    isActive: true,
    comingSoon: true,
  },
  {
    slug: "multi-arena",
    name: "Multi-Arena / Multi-Lapangan",
    summary:
      "Kelola 2–4 lapangan atau panggung paralel yang tetap menyatu dalam satu klasemen.",
    description:
      "Bagi jadwal pertandingan atau penjurian berdasarkan Arena / Lapangan A, B, C. Masing-masing arena memiliki layar skor/proyektor dan wasit sendiri, namun seluruh hasil tetap tergabung rapi ke klasemen atau bagan utama.",
    features: [
      "Pembagian jadwal laga atau penjurian ke beberapa Arena / Lapangan",
      "Layar skor & proyektor terpisah untuk setiap lapangan",
      "Penugasan wasit/juri khusus per arena",
      "Rekap hasil otomatis tergabung ke satu bagan atau klasemen utama",
    ],
    icon: "layout-grid",
    color: "#0F766E",
    useCase: "Turnamen futsal, basket, badminton & babak penyisihan skala besar",
    price: 20000,
    isActive: true,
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
