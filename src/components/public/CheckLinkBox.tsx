'use client';

import React, { useState } from 'react';
import {
  MagnifyingGlass,
  CheckCircle,
  WarningCircle,
  Prohibit,
  ClockCountdown,
  ArrowSquareOut,
} from '@phosphor-icons/react';

interface CheckResult {
  found: boolean;
  slug: string;
  shortUrl?: string;
  judul?: string | null;
  urlTujuan?: string | null;
  status: 'aktif' | 'nonaktif' | 'kedaluwarsa' | 'batas_klik' | 'diblokir' | 'dihapus' | 'tidak_ditemukan';
  statusLabel: string;
  pesan?: string;
  dibuatPadaWib?: string;
  kedaluwarsaPadaWib?: string | null;
}

export function CheckLinkBox() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!input.trim()) {
      setError('Tempelkan tautan pendek atau tulis kode slug terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/public/check-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memeriksa tautan. Silakan coba kembali.');
        setResult(null);
      } else {
        setResult(data as CheckResult);
      }
    } catch {
      setError('Tidak dapat terhubung ke server pemeriksa tautan. Periksa koneksi jaringan Anda.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      id="cek-link"
      className="rounded-2xl border-2 border-ink-primary bg-white p-5 sm:p-7 shadow-brutal scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-lg sm:text-xl font-extrabold text-ink-primary">
          <span className="stabilo-gold">Cek Link</span> sebelum dibuka
        </h2>
        <span className="text-xs font-semibold text-ink-secondary">
          Tidak dihitung sebagai klik
        </span>
      </div>

      <p className="text-sm text-ink-secondary mb-4">
        Tempelkan tautan <code className="font-mono text-xs bg-surface-app px-1.5 py-0.5 rounded text-brand-navy">s.poltekimipas.ac.id/...</code> atau kode slug untuk melihat alamat tujuan aslinya.
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <label htmlFor="input-cek-link" className="block text-sm font-bold text-ink-primary mb-1.5">
            Tautan pendek atau slug
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="input-cek-link"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Contoh: s.poltekimipas.ac.id/k7hm2x atau k7hm2x"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'galat-cek-link' : undefined}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary placeholder:text-ink-secondary/75 font-mono text-sm focus:border-brand-navy"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover active:translate-y-0.5 disabled:opacity-60 transition-all shrink-0"
            >
              <MagnifyingGlass weight="bold" className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Memeriksa...' : 'Periksa Tujuan'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            id="galat-cek-link"
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-sm text-[#B91C1C] font-semibold"
          >
            <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </form>

      <div aria-live="polite" className="mt-4">
        {!loading && !error && !result && (
          <p className="text-xs text-ink-secondary border-t border-slate-200 pt-3">
            Hasil pemeriksaan menampilkan status tautan, tanggal pembuatan dalam WIB, dan domain tujuan secara transparan.
          </p>
        )}

        {loading && (
          <div className="rounded-xl border-2 border-slate-300 bg-surface-app p-4 text-sm font-semibold text-ink-primary">
            Sedang mencocokkan kode tautan dengan basis data resmi Poltekimipas...
          </div>
        )}

        {result && !loading && (
          <div className="rounded-xl border-2 border-ink-primary bg-surface-app p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-sm font-semibold text-brand-navy">
                /{result.slug}
              </span>

              {result.status === 'aktif' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F0FDF4] border border-[#166534] text-[#166534] text-xs font-bold">
                  <CheckCircle weight="fill" className="w-4 h-4" aria-hidden="true" />
                  {result.statusLabel}
                </span>
              )}

              {(result.status === 'diblokir' || result.status === 'tidak_ditemukan' || result.status === 'dihapus') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#B91C1C] text-[#B91C1C] text-xs font-bold">
                  <Prohibit weight="fill" className="w-4 h-4" aria-hidden="true" />
                  {result.statusLabel}
                </span>
              )}

              {(result.status === 'kedaluwarsa' || result.status === 'nonaktif' || result.status === 'batas_klik') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FEF3C7] border border-[#92400E] text-[#92400E] text-xs font-bold">
                  <ClockCountdown weight="fill" className="w-4 h-4" aria-hidden="true" />
                  {result.statusLabel}
                </span>
              )}
            </div>

            {!result.found ? (
              <p className="text-sm text-ink-primary">{result.pesan}</p>
            ) : (
              <dl className="space-y-2 text-sm">
                {result.judul && (
                  <div>
                    <dt className="text-xs font-semibold text-ink-secondary">Judul / keterangan</dt>
                    <dd className="font-bold text-ink-primary">{result.judul}</dd>
                  </div>
                )}

                <div>
                  <dt className="text-xs font-semibold text-ink-secondary">Alamat URL tujuan</dt>
                  <dd className="font-mono text-xs sm:text-sm break-all text-ink-primary bg-white border border-slate-300 rounded-lg p-2.5 mt-1">
                    {result.urlTujuan
                      ? result.urlTujuan
                      : 'Disembunyikan karena tautan telah dihapus atau diblokir oleh pengelola keamanan.'}
                  </dd>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <dt className="text-xs font-semibold text-ink-secondary">Dibuat pada</dt>
                    <dd className="font-semibold text-ink-primary">{result.dibuatPadaWib}</dd>
                  </div>
                  {result.kedaluwarsaPadaWib && (
                    <div>
                      <dt className="text-xs font-semibold text-ink-secondary">Berlaku sampai</dt>
                      <dd className="font-semibold text-ink-primary">{result.kedaluwarsaPadaWib}</dd>
                    </div>
                  )}
                </div>

                {result.status === 'aktif' && result.urlTujuan && (
                  <div className="pt-2">
                    <a
                      href={`/${result.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border-2 border-ink-primary bg-brand-gold text-ink-primary font-bold text-sm hover:bg-brand-gold-soft"
                    >
                      <span>Lanjutkan Buka Tautan</span>
                      <ArrowSquareOut weight="bold" className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </dl>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
