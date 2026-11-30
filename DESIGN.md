# DESIGN.md: Sistem Identitas Visual URL Shortener Resmi Poltekimipas

Dokumen arah desain ini menerjemahkan PRD `s.poltekimipas.ac.id` dan tiga referensi visual terlampir menjadi aturan terukur bagi seluruh halaman publik, dashboard User, dan panel Super Admin.

## Design Read (Antislop Part 3)

- **Halaman Publik (Beranda, Cek Link, Masuk, Ganti Password Awal, Atur 2FA, Halaman Informasi Link):**
  Reading this as: institutional public utility & link verification portal for masyarakat umum dan sivitas Poltekimipas, in a high-contrast editorial neo-brutalist language (Referensi 3), dial `ENERGY 2 / RHYTHM 3 / MOTION 1`.
- **Area Login (Dashboard, Daftar Link, Buat/Edit Link, Statistik & QR, Notifikasi, Profil, Panel Super Admin):**
  Reading this as: analytical link-management & security governance workspace for pegawai, unit kerja, dan Unit TIK Poltekimipas, in a calm soft-surface analytical language (Referensi 1 & 2), dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

## Palet Warna Resmi & Rasio Kontras Terverifikasi (WCAG AA)

Palet dibatasi pada 2 warna inti identitas Poltekimipas (`Biru Tua` dan `Emas`), 1 warna semantik galat (`Merah`), serta netral terukur. Mode terang saja sesuai ketetapan V1 PRD.

| Token | Hex | Peran | Pasangan Kontras Terukur |
| --- | --- | --- | --- |
| `--brand-navy` | `#0E2A5C` | Warna utama tombol aksi primer, kartu gelap publik, garis grafik utama, peta aktif, indikator navigasi aktif | `#FFFFFF` di atas `#0E2A5C` = **13.96:1** (Lulus AA) |
| `--brand-gold` | `#D4A72C` | Aksen tunggal terarah: label stabilo halaman publik, sorotan negara terpilih di peta, lencana perisai resmi | `#141A26` di atas `#D4A72C` = **7.77:1** (Lulus AA) |
| `--brand-gold-soft` | `#F5DF99` | Varian stabilo lembut untuk penanda fokus sekunder pada kartu terang publik | `#0E2A5C` di atas `#F5DF99` = **10.57:1** (Lulus AA) |
| `--ink-primary` | `#141A26` | Teks utama seluruh aplikasi dan garis tepi tegas halaman publik | Di atas `#FFFFFF` = **17.42:1**, di atas `#F4F6FA` = **16.10:1** |
| `--ink-secondary` | `#475569` | Teks pendukung, label tabel, keterangan waktu WIB (dilarang memakai abu muda di bawah 4.5:1) | Di atas `#FFFFFF` = **7.58:1**, di atas `#F4F6FA` = **7.00:1** |
| `--surface-app` | `#F4F6FA` | Latar kanvas area login (dashboard, statistik, admin) sesuai Referensi 1 & 2 | Teks `#141A26` = **16.10:1** |
| `--surface-card` | `#FFFFFF` | Permukaan kartu utama, tabel, sidebar, dan latar beranda publik | Teks `#141A26` = **17.42:1** |
| `--border-control` | `#64748B` | Garis tepi seluruh elemen interaktif (input, select, tombol sekunder) agar memenuhi kontras non-teks >= 3:1 | Di atas `#FFFFFF` = **4.76:1**, di atas `#F4F6FA` = **4.40:1** |
| `--status-danger` | `#B91C1C` | Khusus pesan error, status diblokir, dan aksi hapus/blokir (selalu disertai ikon + teks, bukan warna saja) | Di atas `#FFFFFF` = **6.47:1**, di atas `#FEF2F2` = **5.91:1** |
| `--status-success` | `#166534` | Status link aktif dan baris valid wizard impor Excel (disertai ikon + label teks) | Di atas `#F0FDF4` = **6.81:1** |
| `--status-warning` | `#92400E` | Peringatan masa kedaluwarsa dan kuota mendekati batas (disertai ikon + label teks) | Di atas `#FEF3C7` = **6.37:1** |

## Tipografi

- **Rupa huruf utama (`Plus Jakarta Sans`):** Dipilih karena dirancang khusus dengan proporsi humanis-geometris yang jernih untuk bahasa Indonesia, memberi wibawa institusional pada judul halaman publik sekaligus keterbacaan tinggi pada tabel angka dashboard (`tabular-nums`).
- **Rupa huruf kode pendek (`JetBrains Mono`, ukuran kecil saja):** Dipakai khusus pada potongan slug (`k7hm2x`), NIP 18 digit, alamat IP log audit, dan 10 kode cadangan 2FA agar karakter tidak pernah tertukar. Tidak pernah dipakai untuk judul halaman.

## Motif Identitas & Tuas Liveliness

1. **Satu Titik Fokus per Layar:**
   - Beranda publik: kotak interaktif **Cek Link Resmi** tepat di paruh atas agar masyarakat langsung dapat memeriksa tujuan tautan sebelum mengeklik.
   - Dashboard User: kartu **Buat & Pantau Kuota Link** serta tren klik 30 hari.
   - Detail Link: kartu gabungan **QR Resmi Berlogo + Statistik Geografi & Tren Harian**.
2. **Motif Identitas Ganda yang Konsisten:**
   - **Publik (Referensi 3):** Kartu berbingkai tegas `2px solid #141A26` dengan bayangan padat terarah `0 5px 0 #0E2A5C` (bukan bayangan kabur merata) dan label blok stabilo emas (`#D4A72C`) pada subjudul kunci.
   - **Dashboard (Referensi 1 & 2):** Kanvas `#F4F6FA` tenang dengan kartu putih bersudut `16px`, bilah navigasi kiri dengan penanda aktif garis vertikal kanan `#0E2A5C` setebal `3px`, tooltip grafik gelap melayang `#141A26`, serta peta dunia choropleth SVG berdampingan dengan tabel negara.
3. **Ikonografi (`@phosphor-icons/react`):**
   - Dipilih menggantikan set tipis seragam bawaan AI; bobot `duotone` dipakai khusus pada lencana metrik dashboard (selaras Referensi 1) dan bobot `bold` pada kontrol tegas halaman publik (selaras Referensi 3). Setiap ikon wajib mewakili fungsi nyata.

## Alasan Satu Baris untuk Keputusan Visual Utama (Aturan R-31)

- **Warna Biru Tua `#0E2A5C` & Emas `#D4A72C`:** Menurunkan langsung warna lambang perisai Politeknik Imipas Indonesia agar publik segera mengenali keaslian tautan resmi kampus.
- **Dua Register Tata Letak (Tegas di Publik, Lembut di Dashboard):** Membedakan halaman verifikasi publik yang butuh ketegasan anti-phishing (Referensi 3) dari ruang kerja harian pengelola tautan yang butuh ketenangan baca data (Referensi 1 & 2).
- **Tipografi `Plus Jakarta Sans` + `JetBrains Mono` terbatas:** Menjaga keterbacaan teks bahasa Indonesia yang panjang sekaligus memastikan karakter slug dan NIP 18 digit terbaca presisi tanpa estetika terminal palsu.
- **Skala Spasi Berjenjang:** Memberi jeda struktural antarbagian di beranda publik (RHYTHM 3) dan kepadatan kerja yang rapi tanpa gulir berlebih di layar dashboard maupun ponsel 360 px.
- **Bayangan Padat di Publik vs Elevasi Minimal di Dashboard:** Di halaman publik bayangan padat `0 5px 0` menegaskan kartu interaktif sesuai Referensi 3, sedangkan di dashboard bayangan hanya muncul pada popover, modal, dan tooltip grafik agar hierarki datar tetap bersih.
- **Ilustrasi Garis SVG Kustom di Publik:** Menggambarkan alur nyata pemendekan URL, perisai pemeriksaan domain berbahaya, dan pemindaian kode QR berlogo kampus tanpa memakai ilustrasi karakter stok generik.
- **Mode Terang Saja di V1:** Mengikuti ketetapan eksplisit pemilik produk pada PRD bagian Lingkup ("Tidak dikerjakan: Mode gelap") dan Desain ("Mode terang saja di V1").
