'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  MagnifyingGlass,
  Prohibit,
  CheckCircle,
  ChartBar,
  Trash,
  Power,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { LinkStatusBadge, EffectiveStatus } from '@/components/app/StatusBadge';
import { formatWibDateTime } from '@/lib/time';

interface AdminLinkItem {
  id: string;
  slugUtama: string;
  aliases: string[];
  urlTujuan: string;
  judul: string | null;
  statusDb: 'aktif' | 'nonaktif' | 'diblokir' | 'dihapus';
  statusEfektif: EffectiveStatus;
  jumlahKlik: number;
  diblokirAlasan: string | null;
  dibuat: string;
  pemilik: {
    id: string;
    nama: string;
    nip: string | null;
    email: string | null;
    unitKerja: string | null;
  };
}

export function AdminLinksClient() {
  const [items, setItems] = useState<AdminLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const [blockModalLink, setBlockModalLink] = useState<AdminLinkItem | null>(null);
  const [alasanBlokir, setAlasanBlokir] = useState('');
  const [busy, setBusy] = useState(false);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, status: statusFilter });
      const res = await fetch(`/api/admin/links?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadLinks, 180);
    return () => clearTimeout(t);
  }, [loadLinks]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setBlockModalLink(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function handleBlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!blockModalLink) return;
    if (!alasanBlokir.trim()) {
      setFeedback({ kind: 'err', msg: 'Alasan pemblokiran wajib diisi.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/links', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linkId: blockModalLink.id,
          action: 'block',
          alasan: alasanBlokir.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: data.error || 'Gagal memblokir tautan.' });
      } else {
        setFeedback({
          kind: 'ok',
          msg: `Tautan /${blockModalLink.slugUtama} telah diblokir dan pemilik menerima notifikasi beserta alasannya.`,
        });
        setBlockModalLink(null);
        setAlasanBlokir('');
        await loadLinks();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminAction(
    linkId: string,
    action: 'unblock' | 'deactivate' | 'activate',
    msg: string
  ) {
    setFeedback(null);
    const res = await fetch('/api/admin/links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ linkId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: data.error || 'Tindakan gagal.' });
    } else {
      setFeedback({ kind: 'ok', msg });
      await loadLinks();
    }
  }

  async function handleDelete(item: AdminLinkItem) {
    if (!window.confirm(`Hapus lunak tautan /${item.slugUtama}? Slug ini tidak bisa dipakai ulang selamanya.`)) {
      return;
    }
    const res = await fetch(`/api/links/${item.id}`, { method: 'DELETE' });
    if (res.ok) {
      setFeedback({ kind: 'ok', msg: `Tautan /${item.slugUtama} berhasil dihapus.` });
      await loadLinks();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Semua Tautan Kampus</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Cari, pantau statistik, atau blokir tautan di seluruh akun pegawai dan unit kerja disertai alasan resmi.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm font-semibold ${
            feedback.kind === 'err'
              ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              : 'border-[#166534] bg-[#F0FDF4] text-[#166534]'
          }`}
        >
          {feedback.kind === 'err' ? (
            <WarningCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle weight="fill" className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-8">
          <label htmlFor="cari-semua-link" className="block text-xs font-bold text-ink-secondary mb-1">
            Cari slug, URL tujuan, nama pemilik, NIP, email, atau unit kerja
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              weight="bold"
              className="w-4 h-4 text-ink-secondary absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-semua-link"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Contoh: wisuda, humas@poltekimipas.ac.id, atau slug..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-control-border text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="filter-semua-status" className="block text-xs font-bold text-ink-secondary mb-1">
            Filter status tautan
          </label>
          <select
            id="filter-semua-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
            <option value="kedaluwarsa">Kedaluwarsa</option>
            <option value="batas_klik">Batas Klik</option>
            <option value="diblokir">Diblokir</option>
          </select>
        </div>
      </div>

      {/* Links List */}
      {loading ? (
        <div className="rounded-2xl bg-white p-8 border border-slate-200/80 text-center text-sm font-semibold text-ink-secondary">
          Memuat seluruh tautan kampus...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 border border-slate-200/80 text-center space-y-1">
          <p className="text-base font-bold text-ink-primary">Tidak ada tautan ditemukan</p>
          <p className="text-xs text-ink-secondary">
            Belum ada tautan yang cocok dengan kata kunci atau filter status di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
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
                  <span className="text-xs font-bold text-ink-secondary tabular-nums">
                    {item.jumlahKlik.toLocaleString('id-ID')} klik
                  </span>
                </div>

                {item.judul && (
                  <p className="text-sm font-bold text-ink-primary truncate">{item.judul}</p>
                )}

                <p className="text-xs font-mono text-ink-secondary truncate">{item.urlTujuan}</p>

                <p className="text-xs text-ink-secondary">
                  Pemilik: <strong className="text-ink-primary">{item.pemilik.nama}</strong>
                  {item.pemilik.unitKerja ? ` · ${item.pemilik.unitKerja}` : ''} · Dibuat{' '}
                  {formatWibDateTime(item.dibuat)}
                </p>

                {item.diblokirAlasan && (
                  <p className="text-xs font-bold text-[#B91C1C]">
                    Alasan blokir: {item.diblokirAlasan}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href={`/dashboard/link/${item.id}`}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-brand-navy-tint text-brand-navy text-xs font-bold hover:bg-brand-navy hover:text-white transition-colors"
                >
                  <ChartBar weight="bold" className="w-4 h-4" aria-hidden="true" />
                  <span>Statistik</span>
                </Link>

                {item.statusDb === 'diblokir' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleAdminAction(
                        item.id,
                        'unblock',
                        `Blokir tautan /${item.slugUtama} telah dibuka.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F0FDF4] border border-[#166534] text-[#166534] text-xs font-bold"
                  >
                    <CheckCircle weight="bold" className="w-4 h-4" aria-hidden="true" />
                    <span>Buka Blokir</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setBlockModalLink(item);
                        setAlasanBlokir('');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#B91C1C] text-[#B91C1C] text-xs font-bold hover:bg-[#FEF2F2]"
                    >
                      <Prohibit weight="bold" className="w-4 h-4" aria-hidden="true" />
                      <span>Blokir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleAdminAction(
                          item.id,
                          item.statusDb === 'aktif' ? 'deactivate' : 'activate',
                          `Status tautan /${item.slugUtama} diperbarui.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-control-border text-xs font-bold text-ink-secondary hover:text-ink-primary"
                    >
                      <Power weight="bold" className="w-4 h-4" aria-hidden="true" />
                      <span>{item.statusDb === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  aria-label={`Hapus /${item.slugUtama}`}
                  className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border border-slate-300 text-ink-secondary hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash weight="bold" className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Mandatory Reason Block Modal */}
      {blockModalLink && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-blokir"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-primary/50"
        >
          <div className="bg-white rounded-2xl border-2 border-ink-primary max-w-md w-full p-6 shadow-modal space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="judul-modal-blokir" className="text-lg font-extrabold text-ink-primary">
                Blokir Tautan /{blockModalLink.slugUtama}
              </h2>
              <button
                type="button"
                onClick={() => setBlockModalLink(null)}
                aria-label="Tutup dialog blokir"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl hover:bg-surface-app"
              >
                <X weight="bold" className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleBlockSubmit} className="space-y-4">
              <p className="text-xs text-ink-secondary leading-relaxed">
                Tautan akan segera menampilkan halaman peringatan keamanan resmi Poltekimipas. Alasan di bawah wajib diisi dan akan dikirim ke notifikasi pemilik tautan serta log audit.
              </p>

              <div>
                <label htmlFor="alasan-blokir" className="block text-xs font-bold text-ink-primary mb-1.5">
                  Alasan pemblokiran <span className="text-[#B91C1C]">*</span>
                </label>
                <textarea
                  id="alasan-blokir"
                  rows={3}
                  required
                  value={alasanBlokir}
                  onChange={(e) => setAlasanBlokir(e.target.value)}
                  placeholder="Contoh: Domain tujuan terindikasi mengarah ke halaman tidak resmi di luar kegiatan kampus."
                  className="w-full p-3 rounded-xl border border-control-border text-sm text-ink-primary focus:border-brand-navy"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setBlockModalLink(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-control-border text-sm font-semibold text-ink-secondary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B91C1C] text-white text-sm font-bold"
                >
                  {busy ? 'Memblokir...' : 'Konfirmasi Blokir'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
