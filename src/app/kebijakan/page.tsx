import type { Metadata } from "next";
import Link from "next/link";
import {
  Clock,
  FileCheck2,
  RefreshCcw,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Kebijakan Privasi & Ketentuan Layanan",
  description:
    "Kebijakan privasi, syarat dan ketentuan penggunaan, pembagian tanggung jawab PointKu vs penyelenggara, retensi data otomatis, dan kebijakan refund.",
  alternates: {
    canonical: "https://pointku.my.id/kebijakan",
  },
};

export default function KebijakanPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
        {/* Header */}
        <section className="space-y-3 text-center">
          <Badge
            variant="outline"
            className="gap-1.5 border-[#2B468B]/30 bg-[#EEF2FA] px-3 py-1 text-xs font-semibold text-[#2B468B]"
          >
            <Scale className="size-3.5" />
            Dokumen Resmi PointKu
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#2B2F36] sm:text-4xl">
            Kebijakan Privasi &amp; Ketentuan Layanan
          </h1>
          <p className="text-sm text-muted-foreground">
            Terakhir diperbarui: 20 Desember 2026 &middot; Berlaku untuk seluruh
            pengguna platform <strong>pointku.my.id</strong>
          </p>
        </section>

        {/* Quick Anchors */}
        <nav className="flex flex-wrap justify-center gap-2 text-xs font-medium">
          <a
            href="#privasi"
            className="rounded-full border bg-white px-3.5 py-1.5 text-[#2B2F36] hover:border-[#2B468B]/40 hover:text-[#2B468B]"
          >
            1. Kebijakan Privasi
          </a>
          <a
            href="#ketentuan"
            className="rounded-full border bg-white px-3.5 py-1.5 text-[#2B2F36] hover:border-[#2B468B]/40 hover:text-[#2B468B]"
          >
            2. Syarat &amp; Ketentuan
          </a>
          <a
            href="#tanggung-jawab"
            className="rounded-full border bg-white px-3.5 py-1.5 text-[#2B2F36] hover:border-[#2B468B]/40 hover:text-[#2B468B]"
          >
            3. Tanggung Jawab
          </a>
          <a
            href="#retensi"
            className="rounded-full border bg-white px-3.5 py-1.5 text-[#2B2F36] hover:border-[#2B468B]/40 hover:text-[#2B468B]"
          >
            4. Retensi &amp; Auto-Cleanup
          </a>
          <a
            href="#refund"
            className="rounded-full border bg-white px-3.5 py-1.5 text-[#2B2F36] hover:border-[#2B468B]/40 hover:text-[#2B468B]"
          >
            5. Kebijakan Refund
          </a>
        </nav>

        {/* 1. Kebijakan Privasi */}
        <Card id="privasi" className="scroll-mt-24 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B468B]">
              <ShieldCheck className="size-5" />
              1. Kebijakan Privasi &amp; Pelindungan Data
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-[#2B2F36]">
            <p>
              PointKu menghormati privasi data panitia, dewan juri, peserta, dan
              sekolah yang menggunakan layanan kami:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>
                <strong className="text-[#2B2F36]">Data yang disimpan:</strong>{" "}
                nama &amp; email panitia, nama organisasi/event, daftar peserta
                &amp; nomor urut, nama juri, rubrik, skor, catatan evaluasi, log
                penalti, data bracket, desain sertifikat, serta bukti transfer
                pembayaran.
              </li>
              <li>
                <strong className="text-[#2B2F36]">Isolasi data privat:</strong>{" "}
                halaman Link Rekap Privat (<code>/rekap/[token]</code>) hanya
                mengembalikan data milik 1 peserta terkait dan dipasangi{" "}
                <code>noindex</code> agar tidak terindeks mesin pencari.
              </li>
              <li>
                <strong className="text-[#2B2F36]">Penilaian objektif:</strong>{" "}
                di Portal Dewan Juri, nama sekolah disembunyikan dan hanya
                nomor urut peserta yang ditampilkan untuk menjaga netralitas.
              </li>
              <li>
                <strong className="text-[#2B2F36]">Tanpa penjualan data:</strong>{" "}
                PointKu tidak pernah menjual, menyewakan, atau membagikan data
                peserta maupun panitia kepada pihak ketiga untuk keperluan iklan.
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* 2. Syarat & Ketentuan */}
        <Card id="ketentuan" className="scroll-mt-24 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B468B]">
              <FileCheck2 className="size-5" />
              2. Syarat &amp; Ketentuan Layanan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Model harga PointKu adalah{" "}
                <strong className="text-[#2B2F36]">pay-per-event</strong> tanpa
                biaya langganan bulanan. Pembayaran dilakukan per event atau per
                penambahan modul (add-on).
              </li>
              <li>
                Event baru dan penambahan modul (add-on) hanya akan aktif
                setelah bukti transfer diverifikasi dan disetujui oleh admin
                pusat PointKu. Setelah disetujui,{" "}
                <strong className="text-[#2B2F36]">kuitansi resmi (PDF)</strong>{" "}
                otomatis dapat diunduh dari halaman pembayaran / add-on.
              </li>
              <li>
                Pengguna dilarang menggunakan platform untuk aktivitas ilegal,
                penipuan, percobaan peretasan, atau mengunggah file berbahaya
                pada fitur upload bukti transfer dan template sertifikat.
              </li>
              <li>
                PointKu berhak menangguhkan akses apabila ditemukan pelanggaran
                keamanan atau penyalahgunaan layanan.
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* 3. Pembagian Tanggung Jawab */}
        <Card id="tanggung-jawab" className="scroll-mt-24 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B468B]">
              <Scale className="size-5" />
              3. Pembagian Tanggung Jawab
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA]/40 p-4 text-sm">
                <p className="font-bold text-[#2B468B]">
                  Tanggung Jawab PointKu
                </p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#2B2F36]">
                  <li>
                    Menjaga ketersediaan dan stabilitas sistem selama operasional
                    lomba.
                  </li>
                  <li>
                    Menghitung total skor, penalti, timer, bracket, dan daftar
                    juara sesuai rumus &amp; pengaturan yang disimpan panitia.
                  </li>
                  <li>
                    Melindungi akun panitia, sesi juri, bukti transfer, serta
                    token link rekap privat dengan enkripsi dan validasi akses.
                  </li>
                  <li>
                    Menerbitkan kuitansi elektronik resmi setelah pembayaran
                    disetujui admin.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border bg-[#F8FAFC] p-4 text-sm">
                <p className="font-bold text-[#2B2F36]">
                  Tanggung Jawab Penyelenggara / User
                </p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
                  <li>
                    Memastikan kebenaran input data jenjang, nomor urut peserta,
                    master juri, bobot rubrik (SUM/AVG), dan aturan penalti.
                  </li>
                  <li>
                    Menjaga kerahasiaan password akun,{" "}
                    <strong className="text-[#2B2F36]">Kode PIN Juri</strong>,
                    dan link rekap privat agar tidak tersebar ke pihak tak
                    berwenang.
                  </li>
                  <li>
                    Melakukan verifikasi akhir pada Berita Acara dan peringkat
                    sebelum diumumkan secara resmi kepada peserta.
                  </li>
                  <li>
                    Mengunduh backup (Berita Acara PDF, Excel, dan E-Sertifikat
                    ZIP) sebelum tanggal auto-cleanup berakhir.
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 4. Retensi & Auto-Cleanup */}
        <Card id="retensi" className="scroll-mt-24 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B468B]">
              <Clock className="size-5" />
              4. Retensi &amp; Penghapusan Data Otomatis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <p>
              Demi keamanan privasi peserta dan efisiensi server, data
              operasional lomba{" "}
              <strong className="text-[#2B2F36]">
                tidak disimpan selamanya
              </strong>
              . Saat membuat event, panitia bebas memilih masa simpan{" "}
              <strong className="text-[#2B2F36]">
                2, 3, 4, atau maksimal 5 bulan
              </strong>{" "}
              setelah tanggal selesai acara.
            </p>
            <p>
              Mulai <strong className="text-[#2B2F36]">H-14</strong> sebelum
              tanggal penghapusan, dashboard menampilkan pengingat backup.
              Setelah melewati masa simpan, seluruh skor detail, peserta, juri,
              link rekap, dan file gambar e-sertifikat dihapus otomatis; hanya{" "}
              <strong className="text-[#2B2F36]">arsip ringkas</strong> (nama
              juara &amp; jumlah peserta/juri) dan catatan transaksi keuangan
              yang tetap disimpan.
            </p>
          </CardContent>
        </Card>

        {/* 5. Kebijakan Refund */}
        <Card id="refund" className="scroll-mt-24 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B468B]">
              <RefreshCcw className="size-5" />
              5. Kebijakan Pengembalian Dana (Refund)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-[#2B2F36]">Dapat diajukan:</strong> jika
                terjadi transfer ganda (double payment) atau event/modul gagal
                diaktifkan karena kendala teknis dari pihak PointKu sebelum
                lomba dimulai.
              </li>
              <li>
                <strong className="text-[#2B2F36]">Tidak berlaku:</strong> untuk
                event atau modul add-on yang sudah aktif dan telah digunakan
                untuk input peserta, juri, nilai, atau pertandingan.
              </li>
              <li>
                Pembatalan atau perubahan jadwal lomba oleh penyelenggara dapat
                dikomunikasikan ke admin sebelum masa retensi berakhir.
              </li>
            </ul>
            <p className="pt-2 text-xs">
              Butuh bantuan terkait kebijakan ini? Kembali ke{" "}
              <Link href="/panduan" className="font-semibold text-[#2B468B] underline">
                Panduan Pengguna
              </Link>{" "}
              atau hubungi admin resmi PointKu.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
