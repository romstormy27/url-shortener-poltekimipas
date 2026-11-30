import React from 'react';
import Link from 'next/link';
import { PublicShell } from '@/components/public/PublicShell';

export default function NotFound() {
  const campusUrl = process.env.NEXT_PUBLIC_CAMPUS_URL || 'https://poltekimipas.ac.id';

  return (
    <PublicShell>
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <article className="rounded-3xl border-2 border-ink-primary bg-white p-7 sm:p-10 shadow-brutal space-y-5">
          <span className="inline-block px-3 py-1 rounded-lg border-2 border-ink-primary bg-brand-gold-soft text-brand-navy text-xs font-bold">
            404 · Halaman Tidak Ditemukan
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
            Alamat halaman tidak tersedia
          </h1>
          <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
            Halaman yang Anda tuju tidak terdaftar pada portal pemendek tautan resmi Politeknik Imipas Indonesia. Gunakan tombol di bawah untuk kembali ke beranda atau memeriksa tautan pendek.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[46px] px-5 py-2.5 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover"
            >
              Ke Beranda & Cek Link
            </Link>
            <a
              href={campusUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center min-h-[46px] px-5 py-2.5 rounded-xl border-2 border-ink-primary bg-brand-gold text-ink-primary font-bold text-sm hover:bg-brand-gold-soft"
            >
              Buka Situs Resmi Kampus
            </a>
          </div>
        </article>
      </section>
    </PublicShell>
  );
}
