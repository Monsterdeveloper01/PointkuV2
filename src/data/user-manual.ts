export interface ManualSection {
  id: string;
  category: "Memulai" | "Modul Aktif" | "Portal & Laporan";
  title: string;
  badge?: string;
  summary: string;
  steps: {
    heading: string;
    detail: string;
  }[];
  tips?: string[];
}

export const USER_MANUAL_SECTIONS: ManualSection[] = [
  {
    id: "memulai",
    category: "Memulai",
    title: "1. Pendaftaran & Membuat Event",
    badge: "Panitia",
    summary:
      "Mulai menggunakan PointKu dalam hitungan menit: pilih modul sesuai kebutuhan, buat akun panitia, lalu aktifkan event Anda.",
    steps: [
      {
        heading: "Daftar Akun & Pilih Modul (/register)",
        detail:
          "Pada langkah pertama, pilih modul yang dibutuhkan (Modul Inti Penjurian wajib termasuk, ditambah opsional Live Leaderboard, Bagan & Bracket, atau E-Sertifikat). Klik tombol Selengkapnya untuk melihat detail tiap modul. Lanjutkan mengisi data akun panitia.",
      },
      {
        heading: "Isi Detail Event (/events/new)",
        detail:
          "Masukkan judul lomba, tanggal pelaksanaan (opsional), dan deskripsi singkat. Modul pilihan Anda otomatis tercentang dan total harga dihitung di sisi server.",
      },
      {
        heading: "Transfer & Upload Bukti Pembayaran",
        detail:
          "Setelah membuat event, transfer sesuai total tagihan ke rekening resmi Bank Jago 108049309555 a.n. Farel Fadlillah, lalu upload foto/screenshot bukti transfer (PNG/JPG/WEBP, maks. 5 MB) di menu Pembayaran. Event otomatis AKTIF dan Kode PIN bisa dipakai juri segera setelah diverifikasi oleh admin.",
      },
    ],
    tips: [
      "Tidak ada langganan bulanan — Anda hanya membayar sesuai modul yang diaktifkan pada setiap event.",
      "Gunakan menu Dashboard (/dashboard) untuk berpindah antar event yang pernah Anda buat.",
    ],
  },
  {
    id: "jenjang-peserta-juri",
    category: "Memulai",
    title: "2. Jenjang, Peserta, dan Master Juri",
    badge: "Core",
    summary:
      "Setiap lomba di PointKu dipisahkan secara ketat per Jenjang/Divisi agar data peserta, rubrik, dan peringkat tidak pernah tercampur.",
    steps: [
      {
        heading: "Buat Jenjang / Divisi & Pilih Format Lomba",
        detail:
          "Buka menu Jenjang / Divisi di sidebar event. Gunakan tombol tambah cepat (SD, SMP, SMA/SMK, Umum) atau ketik nama divisi kustom. Bila modul Bracket aktif, pilih Format Lomba: 'Rubrik & Nilai' (otomatis tampil di Rubrik, Penalti, & Aturan Juara) atau 'Bracket (Sistem Gugur)' (otomatis fokus di Bagan & Bracket, tidak perlu mengisi kriteria rubrik).",
      },
      {
        heading: "Tambahkan Peserta Lomba",
        detail:
          "Buka menu Peserta, pilih jenjang wajib, lalu isi kode urut unik (otomatis disarankan seperti P-001) dan nama peserta/tim. Gunakan tombol filter jenjang di atas tabel untuk mengecek daftar tiap divisi.",
      },
      {
        heading: "Daftarkan Master Juri & Penugasan Kriteria",
        detail:
          "Buka menu Master Juri dan masukkan nama lengkap juri/wasit resmi. Pilih akses semua jenjang atau jenjang tertentu, lalu centang Kriteria Utama spesifik (misal: Juri 1 khusus PBB di SD & SMP). Klik ikon pensil kapan saja untuk mengedit penugasan juri.",
      },
    ],
    tips: [
      "Hanya nama yang terdaftar di Master Juri yang dapat masuk ke halaman /juri menggunakan Kode PIN event.",
      "Jenjang yang masih memiliki peserta tidak bisa dihapus sebelum pesertanya dihapus terlebih dahulu.",
    ],
  },
  {
    id: "rubrik",
    category: "Modul Aktif",
    title: "3. Modul Rubrikasi (Rubrik & Bobot)",
    badge: "Wajib",
    summary:
      "Paket wajib penjurian lengkap: rubrik bertingkat per jenjang (duplikasi sekali klik & auto-save), penalti terpisah, juara kustom, monitor live, Berita Acara A4, dan link rekap privat.",
    steps: [
      {
        heading: "Pilih Jenjang & Mode Perhitungan",
        detail:
          "Buka menu Modul Rubrikasi lalu pilih jenjang di bagian atas. Gunakan 'Pengali Nilai' (misal untuk LKBB/Paskibra: skor × pengali) atau 'Bobot Persen (100%)' (total semua sub-kriteria wajib tepat 100%).",
      },
      {
        heading: "Susun Kriteria Utama & Sub-Kriteria",
        detail:
          "Buat Kriteria Utama (contoh: Gerakan di Tempat), lalu tambahkan Sub-Kriteria di dalamnya (contoh: Posisi Sempurna). Pilih tipe nilai: 'Predikat (Tiered)' dengan grup tombol angka (CUKUP 1–3, BAIK 4–6, SANGAT BAIK 7–9) atau 'Rentang (Range)' dengan batas nilai min–max.",
      },
      {
        heading: "Duplikasi Semua ke Jenjang Lain",
        detail:
          "Jika rubrik antar jenjang mirip, klik tombol 'Duplikasi Semua ke Jenjang Lain' di kartu Mode Perhitungan. Centang satu atau beberapa jenjang tujuan untuk menyalin seluruh kriteria sekaligus, lalu sesuaikan seperlunya.",
      },
      {
        heading: "Pengurangan Nilai / Penalti (Bawaan Rubrik)",
        detail:
          "Buka menu Penalti / Pengurangan di sidebar untuk membuat Master Preset Pelanggaran per jenjang (contoh: melewati garis batas −10/kejadian) dan mencatat pengurangan nilai peserta baik lewat preset maupun input manual (catatan wajib). Klik 'Duplikasi ke Jenjang Lain' untuk menyalin semua preset sekaligus. Data penalti disimpan terpisah dari nilai juri sehingga tidak ikut terbagi rata-rata jumlah juri.",
      },
    ],
    tips: [
      "Total skor berbobot selalu dihitung ulang di sisi server agar bebas dari kesalahan hitung.",
      "Auto-save aktif otomatis saat perubahan sudah lengkap dan valid; tombol Simpan Rubrik tetap tersedia jika ingin menyimpan segera.",
      "Saat menambah Sub-Kriteria baru, grup predikat dan angka otomatis menyalin dari item di atasnya. Saat menambah Predikat baru, angka otomatis berlanjut tanpa duplikat.",
    ],
  },
  {
    id: "bracket",
    category: "Modul Aktif",
    title: "4. Modul Bagan & Bracket Turnamen",
    badge: "Rp10.000",
    summary:
      "Buat bagan sistem gugur dengan Drag & Drop, skala fleksibel, BYE otomatis, dan input skor langsung dari HP wasit.",
    steps: [
      {
        heading: "Atur Bagan (Drag & Drop / Otomatis)",
        detail:
          "Buka menu Bagan & Bracket lalu pilih jenjang. Gunakan 'Atur Bagan (Drag & Drop)' untuk menarik peserta langsung ke slot Laga #1 Slot A/B (di HP bisa klik peserta lalu klik slot). Tersedia pula tombol cepat Urut Kode Otomatis dan Acak Otomatis.",
      },
      {
        heading: "Skala & Proteksi Kesalahan",
        detail:
          "Pilih skala bagan (4, 8, 16, atau 32 slot). Sistem otomatis memblokir penyimpanan jika masih ada peserta belum masuk, terjadi duplikasi, atau ada laga kosong (Kosong vs Kosong). Laga yang hanya berisi 1 tim otomatis menjadi BYE dan langsung lolos ke Babak 2.",
      },
      {
        heading: "Input Skor oleh Panitia atau Wasit Bracket",
        detail:
          "Panitia dapat langsung mengubah skor (+/−) dan klik Tetapkan Pemenang di halaman Bagan & Bracket (/events/[id]/bracket). Jika ingin menugaskan wasit di lapangan lewat /juri, centang izin 'Wasit / Operator Bracket' di Master Juri. Juri rubrik biasa tidak akan melihat tab Bracket. Pemenang otomatis melaju ke babak berikutnya dan tersambung ke Juara & Peringkat serta Berita Acara A4.",
      },
    ],
    tips: [
      "Buka tombol 'Tampilan Publik' untuk membagikan bagan langsung ke peserta atau layar proyektor.",
      "Tombol Reset Bagan dilindungi pop-up konfirmasi agar bagan tidak terhapus tidak sengaja.",
    ],
  },
  {
    id: "leaderboard",
    category: "Modul Aktif",
    title: "5. Live Leaderboard & Mode Proyektor",
    badge: "Rp5.000",
    summary:
      "Tampilkan peringkat sementara atau bagan turnamen secara langsung ke publik dengan kontrol jadwal buka dan Mode Proyektor 16:9.",
    steps: [
      {
        heading: "Atur Akses Publik & Jadwal",
        detail:
          "Di menu Atur Leaderboard, panitia bisa mematikan/menyalakan tampilan publik (ON/OFF) serta menentukan 'Jadwal Buka Otomatis'. Event yang disembunyikan tidak akan muncul di halaman publik /leaderboard.",
      },
      {
        heading: "Halaman Publik Pilih Lomba (/leaderboard)",
        detail:
          "Penonton dan peserta cukup membuka /leaderboard lalu mencari nama lomba atau organisasi untuk melihat peringkat tiap jenjang yang sudah dipisahkan.",
      },
      {
        heading: "Auto-Refresh & Mode Proyektor",
        detail:
          "Halaman leaderboard dan tampilan publik bracket otomatis memuat ulang skor setiap 12 detik (dan berhenti sementara jika tab browser tidak aktif). Klik 'Mode Proyektor' untuk tampilan layar penuh kontras tinggi (dark broadcast 16:9) yang pas di layar LED panggung.",
      },
    ],
    tips: [
      "Pada Mode Proyektor untuk Bagan Turnamen dengan 16+ tim, bagan otomatis menggunakan layout simetris kiri-kanan bertemu di Final tengah.",
      "Panitia pemilik event tetap bisa melihat leaderboard dalam 'Mode Pratinjau Panitia' meski akses publik sedang ditutup.",
    ],
  },
  {
    id: "sertifikat",
    category: "Modul Aktif",
    title: "6. Modul E-Sertifikat Otomatis",
    badge: "Rp15.000",
    summary:
      "Upload desain sertifikat Anda sendiri, atur posisi teks & QR Code dengan mini-editor drag & drop, lalu unduh satuan (PDF/PNG) atau massal (.ZIP) langsung dari browser.",
    steps: [
      {
        heading: "Upload Template & Atur Layer di Mini-Editor",
        detail:
          "Buka menu E-Sertifikat (/events/[id]/certificates), klik Upload Template (PNG/JPG/WEBP maks. 8 MB), lalu tambahkan variabel otomatis seperti {{nama_peserta}}, {{gelar_juara}}, {{jenjang}}, {{kode_sertifikat}}, atau QR Code Verifikasi. Geser elemen bebas di atas kanvas (dilengkapi garis bantu rata tengah) dan atur font Google Fonts, ukuran, bold/italic/underline, warna, spasi huruf, shadow, serta lebar kotak teks di Inspector kanan.",
      },
      {
        heading: "Preview Data Asli & Simpan Template",
        detail:
          "Gunakan dropdown 'Preview Data Asli' di atas kanvas untuk melihat hasil akhir menggunakan nama pemenang atau peserta nyata sebelum menyimpan template. Anda bisa membuat banyak template berbeda (misal khusus Juara Utama vs seluruh Peserta).",
      },
      {
        heading: "Generate Satuan atau Massal (.ZIP) & QR Verifikasi",
        detail:
          "Buka tab 'Generate & Download' untuk menarik otomatis daftar pemenang dari AwardRule/Bracket atau seluruh peserta. Isi variabel kustom bila ada, lalu klik PDF/PNG per baris atau 'Generate & Download Semua (.ZIP)'. Setiap QR Code otomatis mengarah ke halaman verifikasi publik /verify/[kode].",
      },
    ],
    tips: [
      "Seluruh proses render PDF/PNG/ZIP berjalan di browser Anda (client-side HTML5 Canvas), sehingga hasil tajam WYSIWYG dan tidak membebani RAM server.",
      "Gunakan fitur 'Lebar Box (%)' agar nama sekolah/instansi yang panjang otomatis terbungkus rapi dan tidak keluar dari pinggiran sertifikat.",
    ],
  },
  {
    id: "portal-juri",
    category: "Portal & Laporan",
    title: "6. Portal Juri (/juri)",
    badge: "Tanpa Login",
    summary:
      "Portal khusus dewan juri tanpa navbar publik dengan alur 3 langkah yang bersih dan cepat: Masuk PIN → Pilih Peserta → Isi Nilai.",
    steps: [
      {
        heading: "Langkah 1 — Masuk dengan PIN & Nama (/juri)",
        detail:
          "Buka /juri di HP atau tablet. Ketik Kode PIN 6 karakter dari panitia dan nama lengkap sesuai yang terdaftar di menu Master Juri (tidak peka huruf besar/kecil).",
      },
      {
        heading: "Langkah 2 — Pilih Peserta",
        detail:
          "Setelah masuk, juri diarahkan ke halaman daftar peserta sesuai jenjang yang ditugaskan. Gunakan tab jenjang, kolom pencarian, atau filter Belum Dinilai/Sudah Dinilai, lalu ketuk kartu peserta untuk membuka form nilai.",
      },
      {
        heading: "Langkah 3 — Isi Nilai & Lanjut Berikutnya",
        detail:
          "Halaman pengisian nilai hanya menampilkan Kriteria Utama yang ditugaskan kepada juri tersebut. Ketuk tombol predikat atau geser slider, tambahkan catatan bila perlu, lalu tekan Simpan Nilai atau Simpan & Berikutnya untuk langsung lanjut ke peserta selanjutnya. Nilai antar juri di kriteria berbeda otomatis digabung tanpa saling menimpa.",
      },
      {
        heading: "Pengawas Penalti di Portal Juri",
        detail:
          "Jika panitia mencentang 'Pengawas Pengurangan Nilai (Penalti)' pada Master Juri, juri tersebut akan melihat tab Input Penalti di /juri (atau langsung terbuka ke form penalti bila tidak memegang kriteria rubrik).",
      },
    ],
  },
  {
    id: "berita-acara",
    category: "Portal & Laporan",
    title: "7. Berita Acara & Export Excel (Gratis)",
    badge: "Bawaan Core",
    summary:
      "Setiap event otomatis mendapatkan fitur cetak Berita Acara resmi ukuran A4 dan export rekap Excel (.xlsx) rapi tanpa biaya tambahan.",
    steps: [
      {
        heading: "Buka Menu Berita Acara & Export",
        detail:
          "Pilih menu Berita Acara & Export di sidebar event (/events/[id]/reports), lalu pilih jenjang yang ingin dicetak atau diunduh.",
      },
      {
        heading: "Export Excel (.xlsx)",
        detail:
          "Klik 'Export Excel (.xlsx)' untuk mengunduh tabel resmi berformat rapi (kop Navy, border, zebra striping, lebar kolom pas). Untuk rubrik tersedia 2 sheet: 'Peringkat Resmi' dan 'Rincian per Juri'.",
      },
      {
        heading: "Cetak Berita Acara (PDF)",
        detail:
          "Klik 'Cetak Berita Acara (PDF)' untuk mencetak dokumen ukuran A4 berisi kop resmi, nomor surat, narasi resmi, tabel hasil/juara, dan kolom tanda tangan otomatis dari Master Juri + Ketua Panitia.",
      },
    ],
    tips: [
      "Di jendela Print Chrome/Edge, matikan centang 'Headers and footers' agar tanggal dan URL localhost tidak ikut tercetak di tepi kertas.",
    ],
  },
  {
    id: "juara-peringkat",
    category: "Portal & Laporan",
    title: "8. Pengaturan Juara & Peringkat (Gratis)",
    badge: "Bawaan Core",
    summary:
      "Rakit daftar gelar juara secara bebas per jenjang (Juara Umum, Utama 1–3, Harapan 1–3, Juara Kostum, dll.) yang otomatis terhubung ke rubrik dan penalti.",
    steps: [
      {
        heading: "Buka Menu Juara & Peringkat",
        detail:
          "Pilih menu Juara & Peringkat di sidebar event (/events/[id]/awards), lalu pilih jenjang yang ingin diatur.",
      },
      {
        heading: "Atur Gelar, Sumber Nilai, & Rentang Rank",
        detail:
          "Pilih sumber nilai: Nilai Akhir (setelah penalti), Nilai Murni (sebelum penalti), atau Kriteria Khusus (centang Kriteria Utama tertentu). Isi rentang peringkat (misal 1–3 untuk Utama 1–3, 4–6 untuk Harapan 1–3) dan Urutan Tampil (angka kecil tampil paling atas). Gunakan 'Duplikasi ke Jenjang Lain' untuk menyalin aturan juara ke divisi lain sekaligus.",
      },
      {
        heading: "Preview Otomatis, Leaderboard, & Berita Acara",
        detail:
          "Daftar pemenang otomatis muncul di bawah form lengkap dengan penanda 'Seri' bila nilai sama. Hasil ini juga langsung tampil di tab 'Rekap Juara & Gelar' Leaderboard serta tabel resmi Berita Acara A4 dan CSV.",
      },
    ],
    tips: [
      "Fitur ini termasuk bawaan Core — tidak memerlukan modul berbayar tambahan.",
      "Jika ada nilai seri, sistem mengurutkan berdasarkan Nilai Akhir lalu kode peserta.",
    ],
  },
  {
    id: "addon-modul",
    category: "Portal & Laporan",
    title: "9. Tambah Modul (Add-on) di Tengah Event",
    badge: "Fleksibel",
    summary:
      "Butuh modul tambahan seperti Bagan & Bracket atau Live Leaderboard saat acara sudah berjalan? Aktifkan langsung tanpa mengganggu lomba.",
    steps: [
      {
        heading: "Buka Tambah Modul",
        detail:
          "Dari sidebar atau halaman Ringkasan event, klik 'Tambah Modul' (/events/[id]/modules/add).",
      },
      {
        heading: "Pilih Modul & Upload Bukti Transfer",
        detail:
          "Pilih modul tambahan yang belum aktif (biaya yang dihitung hanya untuk modul baru saja). Transfer sesuai nominal ke rekening resmi yang tertera, isi nama pengirim, lalu upload bukti transfer untuk menunggu verifikasi admin pusat.",
      },
      {
        heading: "Aktif Otomatis Setelah Disetujui",
        detail:
          "Selama menunggu verifikasi, event, modul yang sudah aktif, peserta, nilai, dan PIN juri tetap berjalan normal. Setelah admin pusat menyetujui pembayaran, menu modul baru otomatis muncul di sidebar panitia.",
      },
    ],
  },
  {
    id: "link-rekap-privat",
    category: "Portal & Laporan",
    title: "10. Link Rekapitulasi Nilai Privat per Peserta",
    badge: "Gratis / Bawaan",
    summary:
      "Bagikan rincian nilai per juri, catatan evaluasi, dan log penalti ke PJ masing-masing sekolah melalui URL acak unik yang privat tanpa perlu login.",
    steps: [
      {
        heading: "Buka Tab Link Rekap Peserta",
        detail:
          "Masuk ke menu Berita Acara & Export (/events/[id]/reports), lalu pilih tab 'Link Rekap Peserta'.",
      },
      {
        heading: "Atur Akses & Privasi Juri",
        detail:
          "Gunakan saklar 'Aktifkan Link Rekap' untuk membuka/menutup akses semua link event sekaligus. Panitia juga bisa memilih apakah nama asli juri ditampilkan (atau disamarkan menjadi Juri 1, Juri 2, dst.) dan apakah catatan evaluasi juri disertakan.",
      },
      {
        heading: "Bagikan Link ke PJ Sekolah",
        detail:
          "Peserta baru otomatis mendapat token unik. Untuk peserta lama, klik 'Generate Token untuk Semua Peserta'. Gunakan tombol 'Salin Link', 'Salin Pesan WA', atau 'Export Daftar Link (CSV)' untuk mengirim ke PJ.",
      },
      {
        heading: "Regenerate Jika Salah Kirim",
        detail:
          "Jika link terlanjur terkirim ke pihak yang salah, klik tombol Regenerate di baris peserta tersebut. Link lama otomatis tidak berlaku lagi.",
      },
    ],
    tips: [
      "Halaman /rekap/[token] otomatis dipasangi noindex agar tidak terindeks mesin pencari.",
      "Setiap link hanya menampilkan nilai milik 1 peserta tersebut — data peserta lain, PIN juri, dan email panitia tidak pernah dikirim.",
      "PJ bisa langsung menekan tombol 'Cetak / Simpan PDF' di halaman rekap untuk menyimpan arsip sekolah.",
    ],
  },
  {
    id: "monitor-nilai-live",
    category: "Portal & Laporan",
    title: "11. Monitor Nilai Live & Prediksi Juara (Khusus Panitia)",
    badge: "Gratis / Bawaan",
    summary:
      "Pantau langsung seluruh nilai yang masuk dari juri, sum per kriteria, log penalti, dan prediksi juara sementara di setiap bidang dalam satu layar.",
    steps: [
      {
        heading: "Buka Menu Monitor Nilai Live",
        detail:
          "Dari sidebar panitia di kelompok 'Hasil & Output', klik 'Monitor Nilai Live' (/events/[id]/live-recap), lalu pilih jenjang/divisi.",
      },
      {
        heading: "Pantau Sum Kriteria & Prediksi Juara",
        detail:
          "Bagian atas menampilkan kartu prediksi juara per bidang sesuai aturan di 'Juara & Peringkat' (atau podium untuk Bracket). Tabel utama menampilkan sum nilai per kriteria utama, nilai mentah, penalti, nilai akhir, dan badge prediksi gelar.",
      },
      {
        heading: "Lihat Rincian per Juri & Penalti",
        detail:
          "Klik baris peserta mana saja untuk membuka detail nilai tiap juri per sub-kriteria, catatan evaluasi, serta log pengurangan nilai tanpa meninggalkan halaman.",
      },
    ],
    tips: [
      "Halaman ini khusus panitia (terlindungi login) dan otomatis diperbarui setiap 10 detik saat tab aktif.",
      "Gunakan tombol 'Matikan Auto-Refresh' bila ingin memeriksa angka statis sementara.",
    ],
  },
  {
    id: "bersihkan-data-event",
    category: "Memulai",
    title: "12. Bersihkan Semua Data Testing Event (Butuh Perizinan dari Admin pusat langsung jika ingin menggunakan fitur ini)",
    badge: "Otorisasi Wajib",
    summary:
      "Kosongkan seluruh data uji coba (nilai, penalti, bracket, peserta, juri, jenjang, dan rubrik) sebelum hari-H tanpa menghapus event atau modul yang sudah aktif.",
    steps: [
      {
        heading: "Klik Ikon Gear di Kartu Event",
        detail:
          "Buka halaman Dashboard (/dashboard), lalu klik ikon gear (Pengaturan) di pojok kanan atas kartu event yang ingin dibersihkan.",
      },
      {
        heading: "Verifikasi Password & Kalimat Konfirmasi",
        detail:
          "Klik 'Bersihkan Semua Data', masukkan password akun login Anda, lalu ketik persis kalimat: \"Saya menghapus data ini dengan sadar\".",
      },
      {
        heading: "Data Operasional Terhapus & Tercatat",
        detail:
          "Seluruh data testing akan dibersihkan sementara status pembayaran, modul aktif, dan PIN event tetap utuh. Aktivitas reset ini otomatis dicatat pada log audit admin.",
      },
    ],
    tips: [
      "Tindakan ini permanen — pastikan Anda tidak menjalankannya pada event yang sudah berjalan dengan nilai resmi.",
      "Percobaan password yang salah dibatasi otomatis untuk mencegah penyalahgunaan.",
    ],
  },
  {
    id: "bersihkan-data-event",
    category: "Memulai",
    title: "12. Bersihkan Semua Data Testing Event",
    badge: "Otorisasi Wajib",
    summary:
      "Kosongkan seluruh data uji coba (nilai, penalti, bracket, peserta, juri, jenjang, dan rubrik) sebelum hari-H tanpa menghapus event atau modul yang sudah aktif.",
    steps: [
      {
        heading: "Klik Ikon Gear di Kartu Event",
        detail:
          "Buka halaman Dashboard (/dashboard), lalu klik ikon gear (Pengaturan) di pojok kanan atas kartu event yang ingin dibersihkan.",
      },
      {
        heading: "Verifikasi Password & Kalimat Konfirmasi",
        detail:
          "Klik 'Bersihkan Semua Data', masukkan password akun login Anda, lalu ketik persis kalimat: \"Saya menghapus data ini dengan sadar\".",
      },
      {
        heading: "Data Operasional Terhapus & Tercatat",
        detail:
          "Seluruh data testing akan dibersihkan sementara status pembayaran, modul aktif, dan PIN event tetap utuh. Aktivitas reset ini otomatis dicatat pada log audit admin.",
      },
    ],
    tips: [
      "Tindakan ini permanen — pastikan Anda tidak menjalankannya pada event yang sudah berjalan dengan nilai resmi.",
      "Percobaan password yang salah dibatasi otomatis untuk mencegah penyalahgunaan.",
    ],
  },
  {
    id: "auto-cleanup-retensi",
    category: "Memulai",
    title: "13. Masa Simpan & Auto-Cleanup Data",
    badge: "Privasi & Storage",
    summary:
      "Data operasional event tidak disimpan selamanya. Panitia bebas memilih masa simpan 2, 3, 4, atau maksimal 5 bulan setelah tanggal selesai acara.",
    steps: [
      {
        heading: "Pilih Tanggal Selesai & Masa Simpan Saat Buat Event",
        detail:
          "Pada halaman /events/new, isi Tanggal Mulai, Tanggal Selesai, lalu pilih masa simpan data (2–5 bulan setelah selesai). Sistem langsung menampilkan tanggal pembersihan otomatis.",
      },
      {
        heading: "Pengingat H-14 di Dashboard",
        detail:
          "Dua minggu sebelum data dibersihkan, kartu event di /dashboard menampilkan pengingat agar panitia segera mengunduh Berita Acara PDF, Excel, dan arsip E-Sertifikat (.ZIP).",
      },
      {
        heading: "Arsip Ringkas Tetap Tersimpan",
        detail:
          "Setelah melewati masa simpan, skor detail, peserta, juri, link rekap, dan file gambar sertifikat dibersihkan otomatis. Ringkasan super ringan (nama pemenang & jumlah peserta/juri) tetap disimpan sebagai arsip event.",
      },
    ],
  },
  {
    id: "timer-lapangan",
    category: "Modul Aktif",
    title: "14. Timer Lapangan & Penalti Otomatis",
    badge: "Termasuk Modul Inti",
    summary:
      "Stopwatch timekeeper per jenjang (mode Global atau Segmen dengan jeda transisi & carry-over) yang otomatis menghitung dan mengirim denda keterlambatan ke PenaltyLog.",
    steps: [
      {
        heading: "Atur Aturan Waktu per Jenjang",
        detail:
          "Buka menu Timer Lapangan (/events/[id]/timer) di tab 'Aturan Waktu'. Pilih mode Global (1 batas total) atau Segmented (mis. PBB 6 menit → jeda → Variasi Formasi 3 menit), aktifkan Carry-Over bila sisa waktu segmen boleh dipakai di segmen berikutnya, lalu atur toleransi dan denda (per detik / per X detik / per menit, CEIL/FLOOR).",
      },
      {
        heading: "Tugaskan Timekeeper di Master Juri",
        detail:
          "Centang izin 'Timekeeper (Timer Lapangan)' pada Master Juri agar petugas lapangan bisa membuka tab Timer Lapangan langsung dari HP melalui /juri tanpa akses mengubah aturan waktu.",
      },
      {
        heading: "Jalankan Stopwatch & Kirim ke Penalti",
        detail:
          "Pilih nomor urut peserta lalu gunakan tombol Mulai, Pause/Jeda, Lanjut Segmen, dan Selesai Total. State tersimpan di localStorage agar aman jika layar ter-refresh. Sebelum menyimpan, tersedia koreksi manual detik sebelum menekan 'Simpan Waktu & Kirim ke Penalti'.",
      },
    ],
  },
  {
    id: "kuitansi-dan-kebijakan",
    category: "Portal & Laporan",
    title: "15. Kuitansi Pembayaran Resmi & Kebijakan Layanan",
    badge: "Bawaan",
    summary:
      "Unduh kuitansi resmi berstempel LUNAS (PDF) untuk setiap pembayaran event awal maupun tambahan add-on yang sudah disetujui admin.",
    steps: [
      {
        heading: "Download Kuitansi Event Awal",
        detail:
          "Setelah pembayaran event disetujui, buka halaman Pembayaran (/events/[id]/payment) lalu klik tombol 'Kuitansi (PDF)' untuk mencetak atau menyimpan sebagai PDF.",
      },
      {
        heading: "Download Kuitansi Tambah Modul (Add-on)",
        detail:
          "Di halaman Tambah Modul (/events/[id]/modules/add), setiap pengajuan berstatus 'Disetujui & Aktif' memiliki tombol 'Kuitansi' di sebelah kanan.",
      },
      {
        heading: "Cek Kebijakan Privasi & Ketentuan",
        detail:
          "Seluruh aturan privasi data, pembagian tanggung jawab antara PointKu dan panitia, jadwal retensi otomatis, serta ketentuan refund dapat dibaca kapan saja di halaman /kebijakan.",
      },
    ],
  },
  {
    id: "tiket-qr-gate-protes",
    category: "Modul Aktif",
    title: "16. Tiket Suporter, QR Gate & Kotak Protes",
    badge: "Add-on Rp25.000",
    summary:
      "Kelola penjualan e-ticket suporter ber-QR Code anti-palsu, scan check-in gerbang lewat HP, klasemen Best Supporter, serta kotak protes digital berbatas waktu di link rekap privat.",
    steps: [
      {
        heading: "Atur Kategori Tiket & Pembayaran",
        detail:
          "Buka menu Tiket & QR Gate (/events/[id]/ticketing) tab 'Pengaturan & Kategori Tiket'. Aktifkan saklar penjualan tiket, isi info rekening/QRIS panitia (uang langsung masuk ke panitia), aktifkan opsi vote sekolah bila ingin klasemen Best Supporter, lalu buat kategori tiket (mis. Reguler, VIP) beserta harga dan kuotanya.",
      },
      {
        heading: "Verifikasi Pembayaran & Kirim E-Ticket",
        detail:
          "Suporter membeli tiket dari halaman publik /events/[id]/beli-tiket lalu mengunggah bukti transfer. Panitia memeriksa bukti di tab 'Daftar Pesanan & Verifikasi' lalu klik Setujui (e-ticket ber-QR unik otomatis terbit) atau Tolak dengan alasan. Kirim link /tiket/[orderToken] lewat tombol WhatsApp sekali klik.",
      },
      {
        heading: "Scan QR Gate di Pintu Masuk",
        detail:
          "Panitia bisa scan langsung dari tab 'Scan QR Gate', atau centang izin 'Petugas QR Gate (Scan Tiket)' di Master Juri agar petugas OSIS login pakai PIN di /juri. Gunakan kamera HP atau ketik kode pendek cadangan (mis. PK-8F4A2). Tiket yang sudah dipakai otomatis ditolak disertai jam check-in.",
      },
      {
        heading: "Kelola Kotak Protes Digital",
        detail:
          "Buka menu Kotak Protes (/events/[id]/protests) untuk mengaktifkan jendela pengajuan protes dan batas waktu (deadline). PJ sekolah mengajukan protes/klarifikasi langsung dari link rekap privat (/rekap/[token]) dan melihat status serta balasan resmi panitia secara terisolasi.",
      },
    ],
    tips: [
      "Pembeli dapat mengunduh E-Ticket sebagai gambar PNG langsung dari HP tanpa menunggu PDF dari server.",
      "Kedua sub-fitur (Tiket Suporter dan Kotak Protes) memiliki saklar aktif terpisah sehingga bisa digunakan sesuai kebutuhan event.",
      "Klasemen Suporter Terbanyak otomatis muncul di menu Juara & Peringkat (/events/[id]/awards) bersama kategori favorit berbasis Like IG (seperti Pasukan Terfavorit & Danton Terfavorit).",
    ],
  },
  {
    id: "turnamen-liga-bracket",
    category: "Modul Aktif",
    title: "17. Turnamen, Liga (Round-Robin) & Bracket",
    badge: "Add-on Rp15.000",
    summary:
      "Kelola turnamen dengan format Gugur Langsung, Liga/Round-Robin, atau Fase Grup → Gugur lengkap dengan klasemen otomatis (poin & selisih gol) serta auto-advance ke bagan gugur.",
    steps: [
      {
        heading: "Pilih Format Turnamen & Pengaturan Poin",
        detail:
          "Buka menu Turnamen, Liga & Bracket (/events/[id]/bracket) tab 'Klasemen & Jadwal Grup'. Pilih format (Gugur Langsung / Liga Round-Robin / Fase Grup → Gugur), atur poin Menang/Seri/Kalah, dan jumlah tim lolos per grup.",
      },
      {
        heading: "Bagi Grup & Buat Jadwal Round-Robin",
        detail:
          "Gunakan tombol 'Bagi Grup Acak' atau buat grup manual lalu pindahkan tim. Klik 'Buat Jadwal Grup' (opsi 1x bertemu atau 2x home-away) untuk menghasilkan jadwal all-play-all otomatis.",
      },
      {
        heading: "Input Skor Wasit & Auto-Advance ke Bracket",
        detail:
          "Wasit dengan izin canManageBracket di Master Juri bisa login pakai 1 PIN yang sama di /juri untuk memilih tab 'Fase Grup' atau 'Babak Gugur'. Setiap skor grup yang disimpan otomatis memperbarui klasemen (PTS, GD, GF). Saat fase grup selesai, klik 'Kirim Tim Lolos ke Bracket' (pola silang A1 vs B2).",
      },
    ],
  },
];
