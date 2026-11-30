'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Script from 'next/script';
import {
  SignIn,
  Eye,
  EyeSlash,
  WarningCircle,
  ShieldCheck,
  Key,
} from '@phosphor-icons/react';

declare global {
  interface Window {
    onTurnstileSuccess?: (token: string) => void;
  }
}

interface LoginFormProps {
  turnstileMode: 'development' | 'production';
  turnstileSiteKey: string;
  initialStep?: 'credentials' | '2fa';
}

export function LoginForm({
  turnstileMode,
  turnstileSiteKey,
  initialStep = 'credentials',
}: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<'credentials' | '2fa'>(
    searchParams.get('tahap') === '2fa' ? '2fa' : initialStep
  );

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(
    turnstileMode === 'development' ? 'dev-local-verified' : ''
  );

  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.onTurnstileSuccess = (token: string) => {
      setTurnstileToken(token);
    };
    return () => {
      delete window.onTurnstileSuccess;
    };
  }, []);

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError('Kolom NIP atau email wajib diisi.');
      return;
    }
    const isNip = /^\d{18}$/.test(trimmed);
    const isEmail = trimmed.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
    if (!isNip && !isEmail) {
      setError('Masukkan NIP tepat 18 digit angka atau alamat email resmi yang valid.');
      return;
    }
    if (!password) {
      setError('Kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: trimmed,
          password,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memproses permintaan masuk.');
        return;
      }

      if (data.nextStep === 'verifikasi_2fa') {
        setStep('2fa');
        setError(null);
        return;
      }
      if (data.nextStep === 'ganti_password') {
        router.push('/akun/ganti-password-awal');
        router.refresh();
        return;
      }
      if (data.nextStep === 'atur_2fa') {
        router.push('/akun/atur-2fa');
        router.refresh();
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Tidak dapat menghubungi server. Periksa koneksi jaringan Anda.');
    } finally {
      setLoading(false);
    }
  }

  async function handle2faSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!totpCode.trim()) {
      setError('Masukkan kode 6 digit authenticator atau kode cadangan 8 karakter.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Kode verifikasi tidak valid.');
        return;
      }
      router.push(data.nextPath || '/dashboard');
      router.refresh();
    } catch {
      setError('Gagal menghubungi server untuk verifikasi 2FA.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-3xl border-2 border-ink-primary bg-white p-6 sm:p-9 shadow-brutal max-w-md w-full mx-auto">
      {turnstileMode === 'production' && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          strategy="afterInteractive"
        />
      )}

      {step === 'credentials' ? (
        <>
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-primary">
              <span className="stabilo-gold">Masuk</span> Akun Kampus
            </h1>
            <p className="text-sm text-ink-secondary mt-2">
              Gunakan NIP 18 digit (pegawai) atau email resmi (unit kerja dan Super Admin).
            </p>
          </div>

          <form onSubmit={handleCredentialsSubmit} noValidate className="space-y-4">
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
              <label htmlFor="login-identifier" className="block text-sm font-bold text-ink-primary mb-1.5">
                NIP atau email
              </label>
              <input
                id="login-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="199001012015031001 atau humas@poltekimipas.ac.id"
                required
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary placeholder:text-ink-secondary/70 text-sm focus:border-brand-navy"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-bold text-ink-primary mb-1.5">
                Kata sandi
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi akun"
                  required
                  className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary placeholder:text-ink-secondary/70 text-sm focus:border-brand-navy"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-1.5 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
                >
                  {showPassword ? (
                    <EyeSlash weight="bold" className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye weight="bold" className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {turnstileMode === 'production' ? (
              <div className="py-1">
                <div
                  className="cf-turnstile"
                  data-sitekey={turnstileSiteKey}
                  data-callback="onTurnstileSuccess"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-surface-app px-3.5 py-2.5 text-xs text-ink-secondary">
                <ShieldCheck weight="fill" className="w-4 h-4 text-brand-navy shrink-0" aria-hidden="true" />
                <span>Proteksi Cloudflare Turnstile aktif (mode uji jaringan lokal).</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base hover:bg-brand-navy-hover active:translate-y-0.5 disabled:opacity-60 transition-all"
            >
              <SignIn weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
            </button>
          </form>

          <p className="text-xs text-ink-secondary mt-5 pt-4 border-t border-slate-200 leading-relaxed">
            Tidak tersedia pendaftaran mandiri. Jika belum memiliki akun atau lupa kata sandi, hubungi pengelola Super Admin di Unit TIK Poltekimipas.
          </p>
        </>
      ) : (
        <>
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-ink-primary">
              <span className="stabilo-gold">Verifikasi 2FA</span> Super Admin
            </h1>
            <p className="text-sm text-ink-secondary mt-2">
              Masukkan 6 digit kode dari aplikasi authenticator Anda, atau salah satu kode cadangan 8 karakter.
            </p>
          </div>

          <form onSubmit={handle2faSubmit} noValidate className="space-y-4">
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
              <label htmlFor="totp-code" className="block text-sm font-bold text-ink-primary mb-1.5">
                Kode Authenticator / Kode Cadangan
              </label>
              <input
                id="totp-code"
                type="text"
                inputMode="text"
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="Contoh: 482910 atau ABCD-EFGH"
                required
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-control-border bg-white text-ink-primary font-mono text-base tracking-wider focus:border-brand-navy"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border-2 border-ink-primary bg-brand-navy text-white font-bold text-sm sm:text-base hover:bg-brand-navy-hover disabled:opacity-60 transition-all"
            >
              <Key weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>{loading ? 'Memeriksa Kode...' : 'Verifikasi & Masuk'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('credentials');
                setTotpCode('');
                setError(null);
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
            >
              Kembali ke halaman NIP / email
            </button>
          </form>
        </>
      )}
    </div>
  );
}
