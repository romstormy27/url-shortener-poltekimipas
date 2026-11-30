import React from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getSessionContext } from '@/lib/auth';
import { PublicShell } from '@/components/public/PublicShell';
import { Setup2faForm } from '@/components/public/Setup2faForm';

export const metadata: Metadata = {
  title: 'Pengaturan Wajib 2FA Super Admin',
};

export const dynamic = 'force-dynamic';

export default async function Setup2faPage() {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect('/masuk');
  }
  if (ctx.user.wajibGantiPassword) {
    redirect('/akun/ganti-password-awal');
  }
  if (ctx.user.peran !== 'super_admin' || ctx.user.totpEnabled) {
    redirect('/dashboard');
  }

  return (
    <PublicShell hideNavLinks>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <Setup2faForm namaAdmin={ctx.user.nama} />
      </section>
    </PublicShell>
  );
}
