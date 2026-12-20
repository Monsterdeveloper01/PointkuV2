<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Prinsip Produk PointKu

- **Tujuan utama software PointKu adalah mempercepat kerja panitia.**
- Saat merancang atau menambah fitur (terutama form, rubrik, peserta, juri, dan pengaturan event), selalu utamakan alur kerja cepat: sediakan duplikasi sekali klik (di tempat maupun lintas jenjang), preset cerdas, edit/hapus yang mudah, dan minimalkan input berulang.
- Pertahankan identitas warna sesuai logo PointKu (`#2B468B` Navy Blue, `#D6000D` Crimson Red, `#2B2F36` Charcoal Slate, permukaan putih & `#F8FAFC`).
- **Dilarang menggunakan dialog bawaan browser** (`window.confirm`, `window.alert`, `window.prompt`). Semua bentuk konfirmasi keputusan panitia maupun juri wajib menggunakan modal pop-up `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`).
- **Wajib perbarui User Manual (`/panduan`) setiap kali membuat modul atau fitur baru.** Tambahkan bagian panduan lengkap dan mudah dipahami di `src/data/user-manual.ts` (termasuk tujuan modul, langkah panitia, langkah juri bila ada, dan tips/FAQ).
- **Wajib perbarui Demo (`/demo`, `prisma/seed-demo.ts`, dan `src/components/demo-live-tour.tsx`) setiap kali membuat modul atau fitur baru.** Pastikan pengunjung selalu bisa mencoba fitur terbaru di tur interaktif `/demo` maupun Read-Only Live Demo (`/demo/demolive` & `/demo/juri`) dengan data contoh yang realistis.
- **Audio Narator Demo (Khusus Agent):** Script generator ElevenLabs disimpan khusus untuk AI agent di `.agents/tools/generate-demo-audio.ts` (bukan di `src/` atau `scripts/`). Setiap kali menambah langkah baru di `DemoLiveTour` atau `DemoJudgeTour`, tambahkan naskahnya lalu jalankan `npx tsx .agents/tools/generate-demo-audio.ts "--only=<key>"` untuk men-generate file MP3 statis ke `public/demo-audio/` tanpa membuang kuota audio lama.
