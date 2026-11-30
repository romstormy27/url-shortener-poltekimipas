'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, Circle, WarningCircle, LockKey, SignOut } from '@phosphor-icons/react';

export function ForceChangePasswordForm({ namaUser }: { namaUser: string }) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndNumber = /[a-zA-Z]/.test(newPassword) && /\d/.test(newPassword);
  const matchesConfirm = newPassword.length > 0 && newPassword === confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!hasMinLen || !hasLetterAndNumber) {
      setError('Kata sandi baru wajib minimal 8 karakter serta mengandung huruf dan angka.');
      return;
    }
    if (!matchesConfirm) {
      setError('Konfirmasi kata sandi baru belum cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan kata sandi baru.');
        return;
      }
      router.push(data.nextPath || '/dashboard');
      router.refresh();
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/masuk');
    router.refresh();
  }

  return (
    <div className="rounded-3xl border-2 border-ink-primary bg-white p-6 sm:p-9 shadow-brutal max-w-lg w-full mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
          <span className="stabilo-gold">Ganti Kata Sandi</span> Pertama
        </h1>
        <p className="text-sm text-ink-secondary mt-2">
          Halo <strong className="text-ink-primary">{namaUser}</strong>. Demi keamanan akun resmi kampus, Anda wajib mengganti kata sandi default sebelum membuka halaman lain.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-sm font-semibold text-[#B91C1C]"
          >
            <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="sandi-baru" className="block text-sm font-bold text-ink-primary mb-1.5">
            Kata sandi baru
          </label>
          <input
            id="sandi-baru"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter (huruf dan angka)"
            required
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
          />
        </div>

        <div>
          <label htmlFor="konfirmasi-sandi" className="block text-sm font-bold text-ink-primary mb-1.5">
            Ulangi kata sandi baru
          </label>
          <input
            id="konfirmasi-sandi"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ketik ulang kata sandi baru"
            required
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
          />
        </div>

        <ul className="rounded-xl border border-slate-300 bg-surface-app p-3.5 space-y-2 text-xs font-semibold">
          <li className="flex items-center gap-2 text-ink-primary">
            {hasMinLen ? (
              <CheckCircle weight="fill" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            ) : (
              <Circle weight="regular" className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            )}
            <span>Minimal 8 karakter ({hasMinLen ? 'terpenuhi' : 'belum terpenuhi'})</span>
          </li>
          <li className="flex items-center gap-2 text-ink-primary">
            {hasLetterAndNumber ? (
              <CheckCircle weight="fill" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            ) : (
              <Circle weight="regular" className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            )}
            <span>Mengandung huruf dan angka ({hasLetterAndNumber ? 'terpenuhi' : 'belum terpenuhi'})</span>
          </li>
          <li className="flex items-center gap-2 text-ink-primary">
            {matchesConfirm ? (
              <CheckCircle weight="fill" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            ) : (
              <Circle weight="regular" className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            )}
            <span>Konfirmasi kata sandi cocok ({matchesConfirm ? 'terpenuhi' : 'belum terpenuhi'})</span>
          </li>
        </ul>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base hover:bg-brand-navy-hover disabled:opacity-60 transition-all"
        >
          <LockKey weight="bold" className="w-5 h-5" aria-hidden="true" />
          <span>{loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
        >
          <SignOut weight="bold" className="w-4 h-4" aria-hidden="true" />
          <span>Keluar Akun</span>
        </button>
      </form>
    </div>
  );
}
