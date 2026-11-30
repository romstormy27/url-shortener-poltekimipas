'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MagnifyingGlass,
  Plus,
  Copy,
  Check,
  QrCode,
  ChartBar,
  PencilSimple,
  Trash,
  Power,
  DownloadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { LinkStatusBadge, EffectiveStatus } from '@/components/app/StatusBadge';
import { formatWibDateTime } from '@/lib/time';

interface LinkListItem {
  id: string;
  slugUtama: string;
  aliases: string[];
  shortUrl: string;
  urlTujuan: string;
  judul: string | null;
  statusEfektif: EffectiveStatus;
  statusDb: 'aktif' | 'nonaktif' | 'diblokir' | 'dihapus';
  kedaluwarsaPada: string | null;
  batasKlik: number | null;
  jumlahKlik: number;
  diblokirAlasan: string | null;
  dibuat: string;
}

export function UserLinksClient({
  initialQuotaUsed,
  quotaLimit,
}: {
  initialQuotaUsed: number;
  quotaLimit: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState<LinkListItem[]>([]);
  const [quotaUsed, setQuotaUsed] = useState(initialQuotaUsed);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [sort, setSort] = useState('terbaru');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModalItem, setQrModalItem] = useState<LinkListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LinkListItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q,
        status: statusFilter,
        sort,
      });
      const res = await fetch(`/api/links?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memuat daftar tautan.');
      } else {
        setItems(data.items || []);
        if (data.quota) {
          setQuotaUsed(data.quota.terpakai);
        }
      }
    } catch {
      setError('Gagal terhubung ke server saat mengambil daftar tautan.');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, sort]);

  useEffect(() => {
    const t = setTimeout(fetchLinks, 180);
    return () => clearTimeout(t);
  }, [fetchLinks]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setQrModalItem(null);
        setDeleteTarget(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function handleToggleStatus(item: LinkListItem) {
    setActionError(null);
    const nextStatus = item.statusDb === 'aktif' ? 'nonaktif' : 'aktif';
    setActionBusy(true);
    try {
      const res = await fetch(`/api/links/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Gagal mengubah status tautan.');
      } else {
        await fetchLinks();
        router.refresh();
      }
    } catch {
      setActionError('Gagal menghubungi server.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setActionError(null);
    setActionBusy(true);
    try {
      const res = await fetch(`/api/links/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Gagal menghapus tautan.');
      } else {
        setDeleteTarget(null);
        await fetchLinks();
        router.refresh();
      }
    } catch {
      setActionError('Gagal menghubungi server.');
    } finally {
      setActionBusy(false);
    }
  }

  const quotaFull = quotaUsed >= quotaLimit;
  const pct = Math.min(100, Math.round((quotaUsed / Math.max(1, quotaLimit)) * 100));

  return (
    <div className="space-y-6">
      {/* Header + Quota Indicator (LINK-05, LINK-10) */}
      <div className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 flex-1 max-w-xl">
          <h1 className="text-2xl font-extrabold text-ink-primary">Daftar Tautan Saya</h1>
          <div className="flex items-center justify-between text-xs font-bold text-ink-secondary tabular-nums">
            <span>Pemakaian kuota link aktif: {quotaUsed} dari {quotaLimit}</span>
            <span>{pct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-surface-app overflow-hidden border border-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                pct >= 90 ? 'bg-[#D4A72C]' : 'bg-brand-navy'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {quotaFull && (
            <p className="text-xs font-semibold text-[#92400E]">
              Kuota link aktif Anda telah penuh ({quotaUsed} dari {quotaLimit}). Nonaktifkan atau hapus link yang sudah selesai agar dapat membuat link baru.
            </p>
          )}
        </div>

        {quotaFull ? (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-200 text-ink-secondary font-bold text-sm"
          >
            <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Buat Link Nonaktif (Kuota Penuh)</span>
          </button>
        ) : (
          <Link
            href="/dashboard/link/buat"
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover shrink-0"
          >
            <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Buat Link Baru</span>
          </Link>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-4 text-sm font-semibold text-[#B91C1C]"
        >
          <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search, Filter, Sort Controls */}
      <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-6">
          <label htmlFor="cari-link" className="block text-xs font-bold text-ink-secondary mb-1">
            Cari slug, judul, atau URL tujuan
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              weight="bold"
              className="w-4 h-4 text-ink-secondary absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-link"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ketik kata kunci pencarian..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-control-border bg-white text-sm text-ink-primary focus:border-brand-navy"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-status" className="block text-xs font-bold text-ink-secondary mb-1">
            Filter status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold text-ink-primary"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
            <option value="kedaluwarsa">Kedaluwarsa</option>
            <option value="batas_klik">Batas Klik Tercapai</option>
            <option value="diblokir">Diblokir</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="urutkan-link" className="block text-xs font-bold text-ink-secondary mb-1">
            Urutkan berdasarkan
          </label>
          <select
            id="urutkan-link"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold text-ink-primary"
          >
            <option value="terbaru">Terbaru Dibuat</option>
            <option value="klik_terbanyak">Klik Terbanyak</option>
            <option value="segera_kedaluwarsa">Segera Kedaluwarsa</option>
          </select>
        </div>
      </div>

      {/* Links List / Table */}
      {loading ? (
        <div className="rounded-2xl bg-white p-8 border border-slate-200/80 text-center text-sm font-semibold text-ink-secondary">
          Memuat daftar tautan Anda...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] p-6 text-sm font-semibold text-[#B91C1C] space-y-3">
          <p>{error}</p>
          <button
            type="button"
            onClick={fetchLinks}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B91C1C] text-white font-bold text-xs"
          >
            Muat Ulang Daftar
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 border border-slate-200/80 text-center space-y-3">
          <p className="text-base font-bold text-ink-primary">
            {q || statusFilter !== 'semua'
              ? 'Tidak ada tautan yang cocok dengan pencarian atau filter Anda'
              : 'Anda belum memiliki tautan pendek'}
          </p>
          <p className="text-sm text-ink-secondary max-w-md mx-auto">
            {q || statusFilter !== 'semua'
              ? 'Ubah kata kunci pencarian atau kembalikan filter status ke Semua Status.'
              : 'Buat tautan pendek pertama Anda untuk membagikan formulir atau dokumen resmi kampus beserta kode QR.'}
          </p>
          {!quotaFull && !q && statusFilter === 'semua' && (
            <div className="pt-1">
              <Link
                href="/dashboard/link/buat"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover"
              >
                <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Buat Tautan Pertama</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const copyValue =
              typeof window !== 'undefined'
                ? `${window.location.origin}/${item.slugUtama}`
                : item.shortUrl;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white p-5 border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/dashboard/link/${item.id}`}
                      className="font-mono text-base font-bold text-brand-navy hover:underline"
                    >
                      /{item.slugUtama}
                    </Link>
                    <LinkStatusBadge status={item.statusEfektif} />
                    {item.aliases.length > 0 && (
                      <span className="text-xs font-semibold text-ink-secondary bg-surface-app px-2 py-0.5 rounded-md">
                        +{item.aliases.length} alias
                      </span>
                    )}
                  </div>

                  {item.judul && (
                    <p className="text-sm font-bold text-ink-primary truncate">{item.judul}</p>
                  )}

                  <p className="text-xs text-ink-secondary truncate font-mono">{item.urlTujuan}</p>

                  {item.statusEfektif === 'diblokir' && item.diblokirAlasan && (
                    <p className="text-xs font-semibold text-[#B91C1C]">
                      Alasan pemblokiran: {item.diblokirAlasan}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary pt-0.5 tabular-nums">
                    <span>
                      <strong className="text-ink-primary">
                        {item.jumlahKlik.toLocaleString('id-ID')}
                      </strong>
                      {item.batasKlik ? ` / ${item.batasKlik.toLocaleString('id-ID')}` : ''} klik
                    </span>
                    <span>Dibuat: {formatWibDateTime(item.dibuat)}</span>
                    {item.kedaluwarsaPada && (
                      <span>Kedaluwarsa: {formatWibDateTime(item.kedaluwarsaPada)}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(copyValue);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-xs font-bold text-ink-primary hover:bg-surface-app"
                  >
                    {copiedId === item.id ? (
                      <Check weight="bold" className="w-4 h-4 text-[#166534]" aria-hidden="true" />
                    ) : (
                      <Copy weight="bold" className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedId === item.id ? 'Tersalin' : 'Salin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQrModalItem(item)}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-xs font-bold text-ink-primary hover:bg-surface-app"
                  >
                    <QrCode weight="bold" className="w-4 h-4 text-brand-navy" aria-hidden="true" />
                    <span>QR</span>
                  </button>

                  <Link
                    href={`/dashboard/link/${item.id}`}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-brand-navy-tint text-brand-navy text-xs font-bold hover:bg-brand-navy hover:text-white transition-colors"
                  >
                    <ChartBar weight="bold" className="w-4 h-4" aria-hidden="true" />
                    <span>Statistik</span>
                  </Link>

                  {item.statusDb !== 'diblokir' && (
                    <>
                      <Link
                        href={`/dashboard/link/${item.id}/edit`}
                        aria-label={`Edit tautan /${item.slugUtama}`}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-control-border text-xs font-bold text-ink-primary hover:bg-surface-app"
                      >
                        <PencilSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                        <span>Edit</span>
                      </Link>

                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleToggleStatus(item)}
                        aria-label={
                          item.statusDb === 'aktif'
                            ? `Nonaktifkan /${item.slugUtama}`
                            : `Aktifkan kembali /${item.slugUtama}`
                        }
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-control-border text-xs font-bold text-ink-secondary hover:text-ink-primary hover:bg-surface-app"
                      >
                        <Power weight="bold" className="w-4 h-4" aria-hidden="true" />
                        <span>{item.statusDb === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Hapus tautan /${item.slugUtama}`}
                    className="inline-flex items-center justify-center min-h-[42px] min-w-[42px] px-2.5 py-2 rounded-xl border border-[#B91C1C]/50 text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash weight="bold" className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* QR Code Download Modal (LINK-11) */}
      {qrModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-qr"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/50"
        >
          <div className="bg-white rounded-2xl border-2 border-ink-primary max-w-sm w-full p-6 shadow-modal space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="judul-modal-qr" className="text-lg font-extrabold text-ink-primary">
                Kode QR /{qrModalItem.slugUtama}
              </h2>
              <button
                type="button"
                onClick={() => setQrModalItem(null)}
                aria-label="Tutup dialog QR"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl hover:bg-surface-app"
              >
                <X weight="bold" className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex justify-center bg-surface-app rounded-xl p-4 border border-slate-200">
              <img
                src={`/api/links/${qrModalItem.id}/qr?format=svg`}
                alt={`Kode QR untuk /${qrModalItem.slugUtama}`}
                width={220}
                height={220}
                className="w-52 h-52 bg-white rounded-xl p-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`/api/links/${qrModalItem.id}/qr?format=png&download=1`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs hover:bg-brand-navy-hover"
              >
                <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>PNG (1024 px)</span>
              </a>
              <a
                href={`/api/links/${qrModalItem.id}/qr?format=svg&download=1`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs hover:bg-surface-app"
              >
                <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>SVG Vektor</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Soft Delete Confirmation Modal (LINK-09) */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-hapus"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/50"
        >
          <div className="bg-white rounded-2xl border-2 border-ink-primary max-w-md w-full p-6 shadow-modal space-y-4">
            <h2 id="judul-modal-hapus" className="text-lg font-extrabold text-ink-primary">
              Hapus Tautan /{deleteTarget.slugUtama}?
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Tautan akan dihapus dan kuota link aktif Anda berkurang 1. Demi mencegah pembajakan tautan lama, slug{' '}
              <strong className="font-mono text-ink-primary">/{deleteTarget.slugUtama}</strong> beserta seluruh aliasnya tidak dapat dipakai kembali oleh siapa pun selamanya.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary hover:bg-surface-app"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B91C1C] text-white text-sm font-bold hover:opacity-90"
              >
                {actionBusy ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
