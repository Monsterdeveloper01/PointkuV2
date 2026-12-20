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
    name: "Modul Inti Penjurian",
    summary:
      "Paket wajib lengkap: rubrik bertingkat, stopwatch timekeeper per segmen, penalti otomatis, dan berita acara.",
    description:
      "Penilaian bertingkat per jenjang, stopwatch timekeeper per segmen, penalti otomatis, dan berita acara. Dalam satu harga (Rp35.000/event) sudah termasuk Master Juri dengan mode Nomor Urut, juara kustom, monitor nilai live, Berita Acara A4/Excel, dan Link Rekap Privat per sekolah.",
    features: [
      "Rubrik bertingkat per jenjang (Pengali Nilai / Bobot Persen 100%, Range & Predikat Tiered, auto-save & duplikasi lintas jenjang)",
      "Stopwatch timekeeper per segmen dengan pause transisi, carry-over sisa waktu & penalti otomatis",
      "Master Juri & penugasan spesifik per Kriteria Utama + mode Nomor Urut (blind judging)",
      "Pengurangan Nilai (Penalti) terpisah — bisa dicatat panitia maupun langsung di halaman nilai juri",
      "Custom Kategori Juara & Peringkat otomatis (Nilai Akhir, Nilai Murni, atau Sum Kriteria Khusus)",
      "Monitor Nilai Live & Prediksi Juara khusus panitia dengan auto-refresh 10 detik",
      "Berita Acara resmi A4, Export Excel (.xlsx), dan Link Rekap Privat per sekolah (/rekap/[token]) gratis",
    ],
    icon: "clipboard-check",
    color: "#2B468B",
    useCase: "Lomba Paskibra/LKBB, Karya Tulis Ilmiah, Debat, Tari & Paduan Suara",
    price: 35000,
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
    name: "Turnamen, Liga & Bracket",
    summary:
      "Kelola fase grup (Round-Robin), klasemen otomatis (poin & selisih gol), hingga bagan gugur dan auto-maju pemenang.",
    description:
      "Kelola fase grup (Round-Robin), klasemen otomatis (poin & selisih gol), hingga bagan gugur dan auto-maju pemenang. Jumlah peserta bukan pangkat 2 otomatis mendapatkan BYE dan langsung lolos ke babak berikutnya.",
    features: [
      "Pilihan format fleksibel: Gugur Langsung, Liga (Round-Robin), atau Fase Grup → Gugur",
      "Pembagian grup manual atau acak + auto-generate jadwal all-play-all (1x / home-away)",
      "Klasemen otomatis real-time (MP, W, D, L, GF, GA, GD, PTS) dengan tie-breaker standar",
      "Auto-advance tim lolos dari fase grup ke bagan gugur dengan pola silang (A1 vs B2)",
      "Wasit input skor fase grup & babak gugur dari HP dengan 1 PIN yang sama (canManageBracket)",
    ],
    icon: "git-fork",
    color: "#0F766E",
    useCase: "Turnamen Futsal, Basket, Badminton, Esports, Debat, & Lomba 17-an",
    price: 15000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "timer-penalty",
    name: "Timer & Penalti",
    summary:
      "Digabungkan gratis ke dalam Modul Inti Penjurian (tidak perlu membeli add-on terpisah).",
    description:
      "Fitur stopwatch timekeeper per segmen, carry-over sisa waktu, dan penalti keterlambatan otomatis kini sudah termasuk di dalam Modul Inti Penjurian.",
    features: [],
    icon: "timer",
    color: "#1E293B",
    useCase: "Digabungkan ke Modul Inti Penjurian (slug: rubric)",
    price: 5000,
    isActive: false,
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
    price: 25000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "certificates",
    name: "Sertifikat Otomatis",
    summary:
      "Digantikan oleh modul E-Sertifikat Otomatis (Rp25.000).",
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
    name: "Tiket Suporter, QR Gate & Kotak Protes",
    summary:
      "Jual e-ticket suporter QR Code anti-palsu, scan check-in gerbang, plus kotak protes digital berbatas waktu.",
    description:
      "Atur jenis tiket (Suporter, Umum, VIP/Pembina) lengkap dengan kuota dan harga. Pembeli mendapat e-ticket ber-QR unik (bisa terhubung ke vote Best Supporter), panitia gerbang cukup membuka /gate dari HP untuk scan — otomatis menolak tiket yang sudah dipakai. Dilengkapi jendela klaim/protes digital berbatas waktu agar sekretariat tetap tertib.",
    features: [
      "Manajemen jenis tiket (Suporter, Umum, VIP/Pembina), kuota & harga",
      "E-ticket otomatis dengan QR Code unik (opsional vote Best Supporter)",
      "Halaman /gate khusus HP panitia gerbang untuk scan cepat",
      "Proteksi anti-tiket ganda: otomatis menolak QR yang sudah check-in",
      "Kotak protes digital berbatas waktu (15–30 menit setelah pengumuman) tercatat rapi di dashboard",
    ],
    icon: "ticket",
    color: "#DC2626",
    useCase: "Lomba Paskibra/LKBB, turnamen futsal, basket, dan kompetisi dance",
    price: 25000,
    isActive: true,
    comingSoon: false,
  },
  {
    slug: "participant-report",
    name: "Rapor Peserta & Kotak Protes",
    summary:
      "Digabungkan ke fitur bawaan Link Rekap Privat dan modul Tiket Suporter, QR Gate & Kotak Protes.",
    description:
      "Rapor nilai peserta privat kini sudah tersedia gratis sebagai fitur bawaan (Link Rekap Peserta), sedangkan Kotak Protes Digital dipindahkan ke modul Tiket Suporter, QR Gate & Kotak Protes.",
    features: [],
    icon: "file-text",
    color: "#1D4ED8",
    useCase: "Deprecated — digabungkan ke fitur inti & modul ticketing-qr",
    price: 15000,
    isActive: false,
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
    price: 25000,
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
