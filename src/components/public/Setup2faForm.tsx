'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  WarningCircle,
  Copy,
  DownloadSimple,
  Check,
  ArrowRight,
} from '@phosphor-icons/react';

export function Setup2faForm({ namaAdmin }: { namaAdmin: string }) {
  const router = useRouter();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secretBase32, setSecretBase32] = useState<string>('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedConfirm, setSavedConfirm] = useState(false);

  useEffect(() => {
    async function loadQr() {
      try {
        const res = await fetch('/api/auth/2fa/setup');
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Gagal menyiapkan kode QR 2FA.');
        } else {
          setQrDataUrl(data.qrDataUrl);
          setSecretBase32(data.secretBase32);
        }
      } catch {
        setError('Tidak dapat memuat pengaturan 2FA dari server.');
      } finally {
        setLoadingInit(false);
      }
    }
    loadQr();
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Masukkan tepat 6 digit angka dari aplikasi authenticator.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verifikasi kode gagal.');
        return;
      }
      setBackupCodes(data.backupCodes);
    } catch {
      setError('Gagal mengirim kode verifikasi.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyCodes() {
    if (!backupCodes) return;
    navigator.clipboard.writeText(backupCodes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function handleDownloadCodes() {
    if (!backupCodes) return;
    const text = [
      'KODE CADANGAN 2FA SUPER ADMIN - URL SHORTENER POLTEKIMIPAS',
      `Akun: ${namaAdmin}`,
      'Simpan di tempat aman. Setiap kode hanya berlaku untuk satu kali pemakaian.',
      '',
      ...backupCodes.map((c, idx) => `${idx + 1}. ${c}`),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kode-cadangan-2fa-poltekimipas.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (backupCodes) {
    return (
      <div className="rounded-3xl border-2 border-ink-primary bg-white p-6 sm:p-9 shadow-brutal max-w-xl w-full mx-auto space-y-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
            Simpan <span className="stabilo-gold">10 Kode Cadangan</span> Anda
          </h1>
          <p className="text-sm text-ink-secondary mt-2">
            2FA TOTP telah aktif. Simpan kesepuluh kode sekali-pakai berikut di pengelola kata sandi sebagai cadangan bila perangkat authenticator Anda hilang.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-ink-primary bg-surface-app p-4 font-mono text-sm font-semibold text-brand-navy">
          {backupCodes.map((bc) => (
            <div key={bc} className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-center">
              {bc}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleCopyCodes}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border-2 border-ink-primary bg-white text-ink-primary font-bold text-sm hover:bg-surface-app"
          >
            {copied ? (
              <Check weight="bold" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
            ) : (
              <Copy weight="bold" className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{copied ? 'Tersalin' : 'Salin Semua Kode'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCodes}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border-2 border-ink-primary bg-brand-gold text-ink-primary font-bold text-sm hover:bg-brand-gold-soft"
          >
            <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Unduh File .txt</span>
          </button>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-control-border bg-surface-app text-sm font-semibold text-ink-primary">
          <input
            type="checkbox"
            checked={savedConfirm}
            onChange={(e) => setSavedConfirm(e.target.checked)}
            className="mt-1 w-4 h-4 accent-brand-navy"
          />
          <span>Saya sudah menyimpan 10 kode cadangan di tempat aman.</span>
        </label>

        <button
          type="button"
          disabled={!savedConfirm}
          onClick={() => {
            router.push('/dashboard');
            router.refresh();
          }}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base hover:bg-brand-navy-hover disabled:opacity-50"
        >
          <span>Lanjut ke Panel Super Admin</span>
          <ArrowRight weight="bold" className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border-2 border-ink-primary bg-white p-6 sm:p-9 shadow-brutal max-w-lg w-full mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
          Wajib Aktifkan <span className="stabilo-gold">2FA TOTP</span>
        </h1>
        <p className="text-sm text-ink-secondary mt-2">
          Setiap akun Super Admin wajib mengaktifkan verifikasi dua langkah menggunakan Google Authenticator, Authy, atau Microsoft Authenticator.
        </p>
      </div>

      {loadingInit && (
        <div className="rounded-xl border border-slate-300 bg-surface-app p-6 text-center text-sm font-semibold text-ink-primary">
          Menyiapkan kunci rahasia dan kode QR 2FA...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-sm font-semibold text-[#B91C1C]"
        >
          <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {qrDataUrl && !loadingInit && (
        <form onSubmit={handleVerify} noValidate className="space-y-4">
          <div className="flex flex-col items-center rounded-2xl border-2 border-ink-primary bg-surface-app p-4 space-y-3">
            <img
              src={qrDataUrl}
              alt="Kode QR pengaturan aplikasi Authenticator Super Admin"
              width={220}
              height={220}
              className="w-52 h-52 rounded-xl border border-slate-300 bg-white p-2"
            />
            <div className="text-center w-full">
              <p className="text-xs font-semibold text-ink-secondary">
                Atau ketik kode kunci manual berikut:
              </p>
              <code className="block mt-1 font-mono text-xs sm:text-sm font-bold text-brand-navy bg-white border border-slate-300 rounded-lg px-3 py-2 break-all">
                {secretBase32}
              </code>
            </div>
          </div>

          <div>
            <label htmlFor="otp-verify" className="block text-sm font-bold text-ink-primary mb-1.5">
              Kode 6 digit dari aplikasi Authenticator
            </label>
            <input
              id="otp-verify"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Contoh: 123456"
              required
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary font-mono text-lg tracking-widest focus:border-brand-navy"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base hover:bg-brand-navy-hover disabled:opacity-60"
          >
            <ShieldCheck weight="bold" className="w-5 h-5" aria-hidden="true" />
            <span>{submitting ? 'Memverifikasi...' : 'Aktifkan 2FA & Buat Kode Cadangan'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
