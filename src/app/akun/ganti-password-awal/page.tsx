import React from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getSessionContext } from '@/lib/auth';
import { PublicShell } from '@/components/public/PublicShell';
import { ForceChangePasswordForm } from '@/components/public/ForceChangePasswordForm';

export const metadata: Metadata = {
  title: 'Wajib Ganti Kata Sandi Awal',
};

export const dynamic = 'force-dynamic';

export default async function ForceChangePasswordPage() {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect('/masuk');
  }
  if (ctx.user.peran === 'super_admin' && ctx.user.totpEnabled && !ctx.session.tahap2faSelesai) {
    redirect('/masuk?tahap=2fa');
  }
  if (!ctx.user.wajibGantiPassword) {
    if (ctx.user.peran === 'super_admin' && !ctx.user.totpEnabled) {
      redirect('/akun/atur-2fa');
    }
    redirect('/dashboard');
  }

  return (
    <PublicShell hideNavLinks>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <ForceChangePasswordForm namaUser={ctx.user.nama} />
      </section>
    </PublicShell>
  );
}
