'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Check, Checks, ArrowRight } from '@phosphor-icons/react';
import { formatWibDateTime } from '@/lib/time';

interface NotificationItem {
  id: string;
  jenis: string;
  pesan: string;
  linkId: string | null;
  dibaca: boolean;
  dibuat: string;
}

export function NotificationsClient() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memuat notifikasi.');
      } else {
        setItems(data.items || []);
        setUnreadCount(data.belumDibaca || 0);
      }
    } catch {
      setError('Gagal terhubung ke server notifikasi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markAllRead() {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semua: true }),
    });
    await loadNotifications();
    router.refresh();
  }

  async function markSingleRead(id: string) {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    await loadNotifications();
    router.refresh();
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Notifikasi</h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Pemberitahuan kedaluwarsa, kuota link aktif, keamanan tautan, dan aktivitas akun (disimpan 90 hari).
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
          >
            <Checks weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Tandai Semua Dibaca ({unreadCount})</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-8 border border-slate-200/80 text-center text-sm font-semibold text-ink-secondary">
          Memuat daftar notifikasi...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] p-6 text-sm font-semibold text-[#B91C1C]">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 border border-slate-200/80 text-center space-y-2">
          <Bell weight="duotone" className="w-10 h-10 text-brand-navy mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-ink-primary">Belum ada notifikasi baru</p>
          <p className="text-xs text-ink-secondary max-w-md mx-auto">
            Saat tautan Anda mendekati tanggal kedaluwarsa, mencapai batas klik, atau kuota mencapai 90%, pemberitahuan akan tampil di halaman ini.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li
              key={n.id}
              className={`rounded-2xl p-5 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.dibaca
                  ? 'bg-white border-slate-200/80'
                  : 'bg-brand-navy-tint/45 border-brand-navy/40'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  {!n.dibaca && (
                    <span className="px-2 py-0.5 rounded-md bg-brand-navy text-white text-[11px] font-bold">
                      Belum Dibaca
                    </span>
                  )}
                  <span className="text-xs font-semibold text-ink-secondary">
                    {formatWibDateTime(n.dibuat)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink-primary leading-relaxed">{n.pesan}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.linkId && (
                  <Link
                    href={`/dashboard/link/${n.linkId}`}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-xs font-bold text-ink-primary hover:bg-surface-app"
                  >
                    <span>Lihat Link</span>
                    <ArrowRight weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}

                {!n.dibaca && (
                  <button
                    type="button"
                    onClick={() => markSingleRead(n.id)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-control-border text-xs font-bold text-ink-secondary hover:text-ink-primary"
                  >
                    <Check weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sudah Dibaca</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
