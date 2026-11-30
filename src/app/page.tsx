import React from 'react';
import Link from 'next/link';
import { SignIn, ShieldCheck, LockKey, EyeSlash } from '@phosphor-icons/react/dist/ssr';
import { getSessionContext } from '@/lib/auth';
import { PublicShell } from '@/components/public/PublicShell';
import { CheckLinkBox } from '@/components/public/CheckLinkBox';
import {
  HeroLinkIllustration,
  CardDomainIllustration,
  CardSecurityIllustration,
  CardQrIllustration,
  CardAnalyticsIllustration,
} from '@/components/public/CampusIllustrations';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const ctx = await getSessionContext();

  return (
    <PublicShell isLoggedIn={Boolean(ctx)}>
      {/* Hero + Focal Point: Cek Link (RHYTHM 3 asymmetric split) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl leading-[1.36] sm:text-4xl sm:leading-[1.36] lg:text-[2.6rem] lg:leading-[1.36] font-extrabold tracking-tight text-ink-primary">
              Tautan pendek resmi{' '}
              <span className="stabilo-gold">Poltekimipas</span> untuk setiap kegiatan kampus
            </h1>

            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl">
              Pegawai dan unit kerja membagikan dokumen, formulir pendaftaran, serta publikasi kampus dengan domain{' '}
              <strong className="text-ink-primary font-semibold">s.poltekimipas.ac.id</strong> agar masyarakat yakin akan keaslian sumbernya.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                href={ctx ? '/dashboard' : '/masuk'}
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base shadow-brutal-ink hover:bg-brand-navy-hover active:translate-y-0.5 transition-all"
              >
                <SignIn weight="bold" className="w-5 h-5" aria-hidden="true" />
                <span>{ctx ? 'Buka Ruang Kerja Tautan' : 'Masuk Pegawai / Unit Kerja'}</span>
              </Link>

              <a
                href="#cek-link"
                className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl border-2 border-ink-primary bg-white text-ink-primary font-bold text-sm sm:text-base hover:bg-surface-app transition-colors"
              >
                Periksa Tautan Pendek
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <HeroLinkIllustration />
          </div>
        </div>

        <div className="mt-10 sm:mt-12">
          <CheckLinkBox />
        </div>
      </section>

      {/* Capabilities Grid following Referensi 3 alternating light/dark brutalist cards */}
      <section id="layanan" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 mb-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold shrink-0">
            <span className="stabilo-gold">Fungsi Layanan</span>
          </h2>
          <p className="text-sm sm:text-base text-ink-secondary max-w-xl">
            Dirancang khusus untuk kebutuhan administrasi akademik, kemahasiswaan, dan kehumasan Politeknik Imipas Indonesia.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Light surface with gold stabilo */}
          <article className="rounded-3xl border-2 border-ink-primary bg-white p-6 sm:p-8 shadow-brutal flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-xl font-extrabold leading-[1.45]">
                <span className="stabilo-gold">Identitas domain</span>
                <br />
                <span className="stabilo-gold">resmi kampus</span>
              </h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Seluruh tautan memakai alamat s.poltekimipas.ac.id dengan slug otomatis yang bebas huruf mirip atau slug kustom pilihan unit.
              </p>
            </div>
            <CardDomainIllustration />
          </article>

          {/* Card 2: Dark navy surface with white stabilo */}
          <article className="rounded-3xl border-2 border-ink-primary bg-brand-navy text-white p-6 sm:p-8 shadow-brutal-ink flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-xl font-extrabold leading-[1.45]">
                <span className="stabilo-white">Penyaringan situs</span>
                <br />
                <span className="stabilo-white">berbahaya otomatis</span>
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                Setiap URL tujuan diperiksa terhadap Google Safe Browsing dan daftar blokir Unit TIK untuk mencegah penyalahgunaan tautan.
              </p>
            </div>
            <CardSecurityIllustration dark />
          </article>

          {/* Card 3: Dark navy surface with gold stabilo */}
          <article className="rounded-3xl border-2 border-ink-primary bg-brand-navy text-white p-6 sm:p-8 shadow-brutal-ink flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-xl font-extrabold leading-[1.45]">
                <span className="stabilo-gold">Kode QR cetak</span>
                <br />
                <span className="stabilo-gold">anti-rusak</span>
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                Unduh QR beresolusi 1024 px (PNG & SVG) berlogo Poltekimipas. Saat dokumen tujuan diperbarui, poster cetak tetap berlaku.
              </p>
            </div>
            <CardQrIllustration dark />
          </article>

          {/* Card 4: Light surface with soft gold stabilo */}
          <article className="rounded-3xl border-2 border-ink-primary bg-surface-app p-6 sm:p-8 shadow-brutal flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-xl font-extrabold leading-[1.45]">
                <span className="stabilo-gold-soft">Statistik kunjungan</span>
                <br />
                <span className="stabilo-gold-soft">tanpa rekam IP</span>
              </h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Pemilik tautan memantau jumlah klik harian, perangkat, sumber rujukan, dan peta negara dalam zona waktu WIB.
              </p>
            </div>
            <CardAnalyticsIllustration />
          </article>
        </div>
      </section>

      {/* Privacy & Governance Block matching Referensi 3 dark 3-column bottom container */}
      <section id="privasi" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 mb-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold shrink-0">
            <span className="stabilo-gold">Pemberitahuan Privasi</span>
          </h2>
          <p className="text-sm sm:text-base text-ink-secondary">
            Kepatuhan pelindungan data pengunjung sesuai UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
          </p>
        </div>

        <div className="rounded-3xl border-2 border-ink-primary bg-ink-primary text-white p-6 sm:p-9 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-slate-700">
          <div className="md:pr-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-brand-gold font-bold text-sm">
              <EyeSlash weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>Tanpa Simpan IP Mentah</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Alamat IP pengunjung tidak pernah disimpan ke basis data. Penghitungan pengunjung unik memakai hash satu arah dengan garam acak yang dihapus setiap pergantian hari.
            </p>
          </div>

          <div className="md:px-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-brand-gold font-bold text-sm">
              <ShieldCheck weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>Akun Terkelola Unit TIK</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Pembuatan tautan dibatasi khusus bagi pegawai dan unit kerja resmi Poltekimipas. Setiap tindakan administratif terekam dalam log audit internal.
            </p>
          </div>

          <div className="md:pl-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-brand-gold font-bold text-sm">
              <LockKey weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>Halaman Informasi Resmi</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Tautan yang telah kedaluwarsa, mencapai batas klik, dinonaktifkan, atau diblokir selalu menampilkan pemberitahuan resmi kampus, bukan halaman galat kosong.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
