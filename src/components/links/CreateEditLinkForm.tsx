'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  DownloadSimple,
  WarningCircle,
  FloppyDisk,
  ChartBar,
  ArrowLeft,
} from '@phosphor-icons/react';

interface CreateEditLinkFormProps {
  mode: 'create' | 'edit';
  quotaFull?: boolean;
  quotaText?: string;
  initialData?: {
    id: string;
    urlTujuan: string;
    slugUtama: string;
    aliases: string[];
    judul: string;
    kedaluwarsaLocal: string;
    batasKlik: string;
    statusDb: 'aktif' | 'nonaktif' | 'diblokir' | 'dihapus';
  };
}

export function CreateEditLinkForm({
  mode,
  quotaFull = false,
  quotaText = '',
  initialData,
}: CreateEditLinkFormProps) {
  const router = useRouter();
  const [urlTujuan, setUrlTujuan] = useState(initialData?.urlTujuan || '');
  const [slug, setSlug] = useState(initialData?.slugUtama || '');
  const [judul, setJudul] = useState(initialData?.judul || '');
  const [kedaluwarsaPada, setKedaluwarsaPada] = useState(initialData?.kedaluwarsaLocal || '');
  const [batasKlik, setBatasKlik] = useState(initialData?.batasKlik || '');
  const [status, setStatus] = useState<'aktif' | 'nonaktif'>(
    initialData?.statusDb === 'nonaktif' ? 'nonaktif' : 'aktif'
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSlugAliasModal, setShowSlugAliasModal] = useState(false);

  const [createdResult, setCreatedResult] = useState<{
    id: string;
    slugUtama: string;
    shortUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowSlugAliasModal(false);
      }
    }
    if (showSlugAliasModal) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSlugAliasModal]);

  const slugChangedInEdit =
    mode === 'edit' &&
    initialData &&
    slug.trim().toLowerCase() !== initialData.slugUtama.toLowerCase();

  async function executeSave() {
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'create' ? '/api/links' : `/api/links/${initialData!.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urlTujuan,
          slug: slug.trim() || undefined,
          judul: judul.trim() || null,
          kedaluwarsaPada: kedaluwarsaPada || null,
          batasKlik: batasKlik.trim() === '' ? null : Number(batasKlik),
          ...(mode === 'edit' ? { status } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan tautan.');
        setShowSlugAliasModal(false);
        return;
      }

      if (mode === 'create') {
        setCreatedResult(data.link);
        router.refresh();
      } else {
        setShowSlugAliasModal(false);
        router.push(`/dashboard/link/${initialData!.id}`);
        router.refresh();
      }
    } catch {
      setError('Gagal menghubungi server. Periksa sambungan jaringan Anda.');
      setShowSlugAliasModal(false);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!urlTujuan.trim()) {
      setError('URL tujuan wajib diisi.');
      return;
    }

    // Warn user before changing primary slug so they know old slug stays alive as alias (LINK-07).
    if (slugChangedInEdit) {
      setShowSlugAliasModal(true);
      return;
    }

    executeSave();
  }

  if (createdResult) {
    const localTestableUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/${createdResult.slugUtama}`
        : createdResult.shortUrl;

    return (
      <div className="rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 max-w-2xl space-y-6">
        <div className="space-y-1.5">
          <span className="inline-block px-3 py-1 rounded-lg bg-[#F0FDF4] border border-[#166534]/40 text-[#166534] text-xs font-bold">
            Tautan Resmi Berhasil Dibuat
          </span>
          <h2 className="text-2xl font-extrabold text-ink-primary">
            Siap dibagikan dan dicetak ke QR
          </h2>
        </div>

        <div className="rounded-xl bg-surface-app border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-secondary">Alamat pendek resmi</p>
            <p className="font-mono text-base sm:text-lg font-bold text-brand-navy break-all">
              {createdResult.shortUrl}
            </p>
            <a
              href={`/${createdResult.slugUtama}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-ink-secondary underline hover:text-brand-navy mt-1 inline-block"
            >
              Uji buka langsung di server ini ({localTestableUrl})
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(localTestableUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover shrink-0"
          >
            {copied ? (
              <Check weight="bold" className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Copy weight="bold" className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{copied ? 'Tersalin' : 'Salin Tautan'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center rounded-xl border border-slate-200 p-4">
          <div className="sm:col-span-5 flex justify-center">
            <img
              src={`/api/links/${createdResult.id}/qr?format=svg`}
              alt={`Kode QR berlogo Poltekimipas untuk /${createdResult.slugUtama}`}
              width={200}
              height={200}
              className="w-44 h-44 rounded-xl border border-slate-200 p-1 bg-white"
            />
          </div>
          <div className="sm:col-span-7 space-y-3">
            <h3 className="text-base font-bold text-ink-primary">
              Kode QR Resmi (Koreksi Galat Tingkat H)
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              QR menyimpan alamat pendek, sehingga tetap terbaca dan berlaku meskipun URL dokumen tujuan Anda ubah di kemudian hari.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={`/api/links/${createdResult.id}/qr?format=png&download=1`}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs hover:bg-brand-navy-hover"
              >
                <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Unduh PNG (1024 px)</span>
              </a>
              <a
                href={`/api/links/${createdResult.id}/qr?format=svg&download=1`}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs hover:bg-surface-app"
              >
                <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Unduh SVG</span>
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href={`/dashboard/link/${createdResult.id}`}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-surface-app border border-control-border text-ink-primary font-bold text-sm hover:bg-slate-200/70"
          >
            <ChartBar weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Buka Statistik & Detail</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setCreatedResult(null);
              setUrlTujuan('');
              setSlug('');
              setJudul('');
              setKedaluwarsaPada('');
              setBatasKlik('');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold text-brand-navy hover:underline"
          >
            Buat Tautan Lainnya
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-5">
      <Link
        href="/dashboard/link"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand-navy min-h-[40px]"
      >
        <ArrowLeft weight="bold" className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Daftar Link</span>
      </Link>

      <div className="rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-ink-primary">
            {mode === 'create' ? 'Buat Tautan Pendek Baru' : `Edit Tautan /${initialData?.slugUtama}`}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {mode === 'create'
              ? `URL tujuan diperiksa otomatis terhadap domain terlarang dan Google Safe Browsing. ${quotaText}`
              : 'Perubahan tujuan, batas klik, atau status langsung memperbarui cache redirect seketika.'}
          </p>
        </div>

        {mode === 'create' && quotaFull && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-xl border-2 border-[#92400E] bg-[#FEF3C7] p-4 text-sm font-semibold text-[#92400E]"
          >
            <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Kuota link aktif Anda telah penuh ({quotaText}). Nonaktifkan atau hapus link yang sudah selesai digunakan, atau hubungi Super Admin Unit TIK untuk menaikkan kuota.
            </span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} noValidate className="space-y-5">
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
            <label htmlFor="field-url" className="block text-sm font-bold text-ink-primary mb-1.5">
              URL tujuan <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="field-url"
              type="url"
              value={urlTujuan}
              onChange={(e) => setUrlTujuan(e.target.value)}
              placeholder="https://docs.google.com/forms/d/e/..."
              required
              disabled={mode === 'create' && quotaFull}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
            />
            <p className="text-xs text-ink-secondary mt-1">
              Wajib diawali http:// atau https://, maksimal 2.048 karakter. Tidak boleh mengarah ke pemendek publik lain.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="field-slug" className="block text-sm font-bold text-ink-primary mb-1.5">
                Slug kustom {mode === 'create' && <span className="font-normal text-ink-secondary">(opsional)</span>}
              </label>
              <input
                id="field-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={mode === 'create' ? 'Kosongkan untuk 6 karakter otomatis' : 'Slug utama'}
                disabled={mode === 'create' && quotaFull}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary font-mono text-sm focus:border-brand-navy"
              />
              <p className="text-xs text-ink-secondary mt-1">
                3 sampai 50 karakter: huruf, angka, dan tanda hubung (-).
              </p>
            </div>

            <div>
              <label htmlFor="field-judul" className="block text-sm font-bold text-ink-primary mb-1.5">
                Judul atau catatan <span className="font-normal text-ink-secondary">(opsional)</span>
              </label>
              <input
                id="field-judul"
                type="text"
                maxLength={255}
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Pendaftaran Wisuda 2026"
                disabled={mode === 'create' && quotaFull}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
              />
            </div>
          </div>

          {mode === 'edit' && initialData && initialData.aliases.length > 0 && (
            <div className="rounded-xl bg-surface-app border border-slate-200 p-3.5 text-xs text-ink-secondary">
              <strong className="text-ink-primary">Alias slug lama yang tetap aktif:</strong>{' '}
              <span className="font-mono text-brand-navy">
                {initialData.aliases.map((a) => `/${a}`).join(', ')}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="field-expiry" className="block text-sm font-bold text-ink-primary mb-1.5">
                Tanggal kedaluwarsa WIB <span className="font-normal text-ink-secondary">(opsional)</span>
              </label>
              <input
                id="field-expiry"
                type="datetime-local"
                value={kedaluwarsaPada}
                onChange={(e) => setKedaluwarsaPada(e.target.value)}
                disabled={mode === 'create' && quotaFull}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
              />
            </div>

            <div>
              <label htmlFor="field-click-cap" className="block text-sm font-bold text-ink-primary mb-1.5">
                Batas maksimum klik <span className="font-normal text-ink-secondary">(opsional)</span>
              </label>
              <input
                id="field-click-cap"
                type="number"
                min={1}
                value={batasKlik}
                onChange={(e) => setBatasKlik(e.target.value)}
                placeholder="Tanpa batas jika dikosongkan"
                disabled={mode === 'create' && quotaFull}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary text-sm focus:border-brand-navy"
              />
            </div>
          </div>

          {mode === 'edit' && (
            <div>
              <label htmlFor="field-status" className="block text-sm font-bold text-ink-primary mb-1.5">
                Status tautan
              </label>
              <select
                id="field-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'aktif' | 'nonaktif')}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-control-border bg-white text-ink-primary text-sm font-semibold focus:border-brand-navy"
              >
                <option value="aktif">Aktif (mengarahkan pengunjung ke URL tujuan)</option>
                <option value="nonaktif">Nonaktif sementara (menampilkan halaman informasi resmi)</option>
              </select>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading || (mode === 'create' && quotaFull)}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover disabled:opacity-50 transition-colors"
            >
              <FloppyDisk weight="bold" className="w-5 h-5" aria-hidden="true" />
              <span>
                {loading
                  ? 'Menyimpan...'
                  : mode === 'create'
                  ? 'Simpan & Buat QR'
                  : 'Simpan Perubahan'}
              </span>
            </button>

            <Link
              href="/dashboard/link"
              className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
            >
              Batal
            </Link>
          </div>
        </form>
      </div>

      {/* Slug Change Alias Confirmation Modal per LINK-07 */}
      {showSlugAliasModal && initialData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-dialog-alias"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/50"
        >
          <div className="bg-white rounded-2xl border-2 border-ink-primary max-w-md w-full p-6 shadow-modal space-y-4">
            <h2 id="judul-dialog-alias" className="text-lg font-extrabold text-ink-primary">
              Konfirmasi Penggantian Slug Utama
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Anda mengubah slug dari{' '}
              <code className="font-mono font-bold text-brand-navy">/{initialData.slugUtama}</code> menjadi{' '}
              <code className="font-mono font-bold text-brand-navy">/{slug.trim().toLowerCase()}</code>.
            </p>
            <p className="text-xs bg-surface-app border border-slate-200 rounded-xl p-3 text-ink-primary leading-relaxed">
              Slug lama <strong>/{initialData.slugUtama}</strong> akan tetap aktif sebagai alias menuju tautan yang sama agar poster dan QR lama tidak rusak, tidak menambah pemakaian kuota, serta tidak bisa diambil akun lain.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSlugAliasModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:bg-surface-app"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={executeSave}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-brand-navy text-white text-sm font-bold hover:bg-brand-navy-hover"
              >
                {loading ? 'Menyimpan...' : 'Ya, Simpan Slug Baru'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
