import React from 'react';
import type { Metadata } from 'next';
import { requirePageUser } from '@/lib/auth';
import { countUserActiveLinks } from '@/lib/slug-service';
import { formatWibDateTime } from '@/lib/time';
import { ProfilePasswordForm } from '@/components/app/ProfilePasswordForm';

export const metadata: Metadata = {
  title: 'Profil & Keamanan Akun',
};

export const dynamic = 'force-dynamic';

export default async function ProfilPage() {
  const ctx = await requirePageUser();
  const activeCount = await countUserActiveLinks(ctx.user.id);
  const { user } = ctx;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Profil & Keamanan Akun</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Data identitas akun Anda hanya dapat dilihat oleh Anda sendiri dan Super Admin Unit TIK sesuai ketentuan pelindungan data pribadi.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-6 sm:p-7 border border-slate-200/80">
        <h2 className="text-lg font-bold text-ink-primary mb-4">Informasi Identitas Akun</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-sm">
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Nama Lengkap / Nama Unit</dt>
            <dd className="font-bold text-ink-primary mt-0.5">{user.nama}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Peran & Tipe Akun</dt>
            <dd className="font-semibold text-ink-primary mt-0.5">
              {user.peran === 'super_admin'
                ? 'Super Admin (Unit TIK)'
                : user.tipe === 'unit'
                ? 'User · Unit Kerja'
                : 'User · Pegawai Perorangan'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-ink-secondary">NIP (18 Digit)</dt>
            <dd className="font-mono font-semibold text-ink-primary mt-0.5">
              {user.nip || 'Tidak digunakan (Akun Unit)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Alamat Email</dt>
            <dd className="font-semibold text-ink-primary mt-0.5">{user.email || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Unit Kerja</dt>
            <dd className="font-semibold text-ink-primary mt-0.5">{user.unitKerja || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Kuota Tautan Aktif</dt>
            <dd className="font-bold text-brand-navy mt-0.5 tabular-nums">
              {activeCount} terpakai dari batas {user.kuota} tautan aktif
            </dd>
          </div>
          {user.peran === 'super_admin' && (
            <div>
              <dt className="text-xs font-bold text-ink-secondary">Status 2FA Authenticator</dt>
              <dd className="font-bold text-[#166534] mt-0.5">
                {user.totpEnabled ? 'Aktif' : 'Belum Diatur'}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-bold text-ink-secondary">Terdaftar Sejak</dt>
            <dd className="font-semibold text-ink-primary mt-0.5">
              {formatWibDateTime(user.dibuatPada)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl bg-white p-6 sm:p-7 border border-slate-200/80">
        <h2 className="text-lg font-bold text-ink-primary mb-1">Ganti Kata Sandi</h2>
        <p className="text-xs text-ink-secondary mb-5">
          Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
        </p>
        <ProfilePasswordForm />
      </section>
    </div>
  );
}
