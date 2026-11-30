'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { formatWibDateTime } from '@/lib/time';

interface AuditLogEntry {
  id: string;
  aksi: string;
  target: string | null;
  detail: Record<string, unknown> | null;
  ip: string | null;
  waktu: string;
  aktorNama: string;
  aktorIdentitas: string | null;
}

export function AdminAuditClient() {
  const [items, setItems] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [aksi, setAksi] = useState('semua');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, aksi });
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [q, aksi, fromDate, toDate]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 180);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Audit Log Keamanan</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Rekam jejak seluruh percobaan login, perubahan akun, impor Excel, pemblokiran link, dan pengaturan sistem (disimpan 2 tahun).
        </p>
      </div>

      <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-5">
          <label htmlFor="cari-audit" className="block text-xs font-bold text-ink-secondary mb-1">
            Cari pelaku, target, atau IP
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              weight="bold"
              className="w-4 h-4 text-ink-secondary absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-audit"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ketik nama, NIP, slug, atau IP..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-control-border text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-aksi" className="block text-xs font-bold text-ink-secondary mb-1">
            Jenis aksi
          </label>
          <select
            id="filter-aksi"
            value={aksi}
            onChange={(e) => setAksi(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-control-border bg-white text-sm font-semibold"
          >
            <option value="semua">Semua Aksi</option>
            <option value="LOGIN_BERHASIL">LOGIN_BERHASIL</option>
            <option value="LOGIN_GAGAL">LOGIN_GAGAL</option>
            <option value="AKUN_TERKUNCI_GAGAL_LOGIN">AKUN_TERKUNCI_GAGAL_LOGIN</option>
            <option value="BUAT_AKUN">BUAT_AKUN</option>
            <option value="IMPOR_AKUN_MASSAL">IMPOR_AKUN_MASSAL</option>
            <option value="RESET_PASSWORD_AKUN">RESET_PASSWORD_AKUN</option>
            <option value="BLOKIR_LINK">BLOKIR_LINK</option>
            <option value="BUKA_BLOKIR_LINK">BUKA_BLOKIR_LINK</option>
            <option value="UBAH_PASSWORD_DEFAULT_SISTEM">UBAH_PASSWORD_DEFAULT_SISTEM</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="audit-dari" className="block text-xs font-bold text-ink-secondary mb-1">
            Dari (WIB)
          </label>
          <input
            id="audit-dari"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-control-border text-xs"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="audit-sampai" className="block text-xs font-bold text-ink-secondary mb-1">
            Sampai (WIB)
          </label>
          <input
            id="audit-sampai"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-control-border text-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm font-semibold text-ink-secondary">
            Memuat catatan audit...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm font-bold text-ink-primary">
            Tidak ada entri audit log yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-surface-app text-xs font-bold text-ink-secondary border-b border-slate-200">
                  <th className="py-3.5 px-4">Waktu (WIB)</th>
                  <th className="py-3.5 px-4">Pelaku</th>
                  <th className="py-3.5 px-4">Aksi</th>
                  <th className="py-3.5 px-4">Target & Detail</th>
                  <th className="py-3.5 px-4">Alamat IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-app/50">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-ink-secondary">
                      {formatWibDateTime(item.waktu)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="block font-bold text-ink-primary">{item.aktorNama}</span>
                      {item.aktorIdentitas && (
                        <span className="block font-mono text-[11px] text-ink-secondary">
                          {item.aktorIdentitas}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-brand-navy">
                      {item.aksi}
                    </td>
                    <td className="py-3 px-4">
                      <span className="block font-mono text-xs font-semibold text-ink-primary">
                        {item.target || '-'}
                      </span>
                      {item.detail && Object.keys(item.detail).length > 0 && (
                        <code className="block text-[11px] text-ink-secondary mt-0.5 break-all">
                          {JSON.stringify(item.detail)}
                        </code>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-ink-secondary">
                      {item.ip || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
