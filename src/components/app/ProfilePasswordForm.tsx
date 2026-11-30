'use client';

import React, { useState } from 'react';
import { CheckCircle, WarningCircle, LockKey } from '@phosphor-icons/react';

export function ProfilePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Seluruh kolom kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengganti kata sandi.');
      } else {
        setSuccess(true);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }

  return (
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

      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#166534] bg-[#F0FDF4] p-3.5 text-sm font-semibold text-[#166534]"
        >
          <CheckCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Kata sandi akun Anda berhasil diperbarui.</span>
        </div>
      )}

      <div>
        <label htmlFor="prof-curr-pw" className="block text-sm font-bold text-ink-primary mb-1.5">
          Kata sandi saat ini
        </label>
        <input
          id="prof-curr-pw"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
          className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-control-border bg-white text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="prof-new-pw" className="block text-sm font-bold text-ink-primary mb-1.5">
            Kata sandi baru
          </label>
          <input
            id="prof-new-pw"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min. 8 karakter, huruf & angka"
            required
            className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-control-border bg-white text-sm"
          />
        </div>

        <div>
          <label htmlFor="prof-conf-pw" className="block text-sm font-bold text-ink-primary mb-1.5">
            Ulangi kata sandi baru
          </label>
          <input
            id="prof-conf-pw"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-control-border bg-white text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover disabled:opacity-60"
      >
        <LockKey weight="bold" className="w-4 h-4" aria-hidden="true" />
        <span>{loading ? 'Menyimpan...' : 'Perbarui Kata Sandi'}</span>
      </button>
    </form>
  );
}
