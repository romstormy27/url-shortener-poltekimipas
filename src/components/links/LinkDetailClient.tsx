'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Copy,
  Check,
  DownloadSimple,
  PencilSimple,
  CursorClick,
  Users,
  Devices,
  Browser,
  Desktop,
  ShareNetwork,
  TrendUp,
  TrendDown,
} from '@phosphor-icons/react';
import { LinkStatusBadge, EffectiveStatus } from '@/components/app/StatusBadge';
import { WorldGeographyCard, CountryStatItem } from '@/components/analytics/WorldGeographyCard';
import { ClicksTrendChart, DailyClickPoint } from '@/components/analytics/ClicksTrendChart';
import { formatWibDateTime } from '@/lib/time';

interface LinkSummaryProps {
  id: string;
  slugUtama: string;
  aliases: string[];
  shortUrl: string;
  urlTujuan: string;
  judul: string | null;
  statusEfektif: EffectiveStatus;
  kedaluwarsaPada: string | null;
  batasKlik: number | null;
  jumlahKlik: number;
  diblokirAlasan: string | null;
  dibuat: string;
}

interface StatsResponse {
  totalKlikRentang: number;
  totalKlikSepanjangWaktu: number;
  pengunjungUnik: number;
  perubahanPersen: number | null;
  klikHarian: DailyClickPoint[];
  perangkat: Array<{ nama: string; klik: number }>;
  browser: Array<{ nama: string; klik: number }>;
  os: Array<{ nama: string; klik: number }>;
  referrer: Array<{ nama: string; klik: number }>;
  negara: CountryStatItem[];
}

function BreakdownListCard({
  title,
  icon: Icon,
  rows,
  total,
}: {
  title: string;
  icon: React.ElementType;
  rows: Array<{ nama: string; klik: number }>;
  total: number;
}) {
  return (
    <section className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="w-8 h-8 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
          <Icon weight="duotone" className="w-5 h-5" aria-hidden="true" />
        </span>
        <h2 className="text-base font-bold text-ink-primary">{title}</h2>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-ink-secondary bg-surface-app rounded-xl p-4">
          Belum ada data pada rentang waktu ini.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const pct = total > 0 ? Math.round((r.klik / total) * 100) : 0;
            return (
              <li key={r.nama} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-ink-primary truncate pr-2">{r.nama}</span>
                  <span className="text-ink-secondary tabular-nums shrink-0">
                    {r.klik.toLocaleString('id-ID')} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-app overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-navy"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function LinkDetailClient({ link }: { link: LinkSummaryProps }) {
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadStats = useCallback(async () => {
    if (range === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('from', customFrom);
        params.set('to', customTo);
      }
      const res = await fetch(`/api/links/${link.id}/stats?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memuat statistik klik.');
      } else {
        setStats(data as StatsResponse);
      }
    } catch {
      setError('Tidak dapat menghubungi server statistik.');
    } finally {
      setLoading(false);
    }
  }, [link.id, range, customFrom, customTo]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const copyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${link.slugUtama}`
      : link.shortUrl;

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/link"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand-navy min-h-[40px]"
      >
        <ArrowLeft weight="bold" className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Daftar Tautan</span>
      </Link>

      {/* Top Card: Link Identity + QR Download (LINK-11) */}
      <div className="rounded-2xl bg-white p-5 sm:p-7 border border-slate-200/80 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-extrabold text-brand-navy">
              /{link.slugUtama}
            </h1>
            <LinkStatusBadge status={link.statusEfektif} />
          </div>

          {link.judul && (
            <p className="text-base font-bold text-ink-primary">{link.judul}</p>
          )}

          <p className="text-xs sm:text-sm font-mono text-ink-secondary break-all bg-surface-app rounded-xl px-3.5 py-2.5 border border-slate-200">
            {link.urlTujuan}
          </p>

          {link.aliases.length > 0 && (
            <p className="text-xs text-ink-secondary">
              <strong className="text-ink-primary">Alias aktif:</strong>{' '}
              <span className="font-mono text-brand-navy">
                {link.aliases.map((a) => `/${a}`).join(', ')}
              </span>
            </p>
          )}

          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-secondary tabular-nums">
            <span>Dibuat: {formatWibDateTime(link.dibuat)}</span>
            {link.kedaluwarsaPada && (
              <span>Kedaluwarsa: {formatWibDateTime(link.kedaluwarsaPada)}</span>
            )}
            {link.batasKlik && (
              <span>Batas klik: {link.batasKlik.toLocaleString('id-ID')}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(copyUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
            >
              {copied ? (
                <Check weight="bold" className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Copy weight="bold" className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin Tautan Pendek'}</span>
            </button>

            {link.statusEfektif !== 'diblokir' && (
              <Link
                href={`/dashboard/link/${link.id}/edit`}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs sm:text-sm hover:bg-surface-app"
              >
                <PencilSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
                <span>Edit Tautan</span>
              </Link>
            )}
          </div>
        </div>

        {/* QR Preview & PNG 1024px / SVG Downloads */}
        <div className="lg:col-span-4 rounded-2xl bg-surface-app p-4 border border-slate-200 flex flex-col items-center text-center space-y-3">
          <img
            src={`/api/links/${link.id}/qr?format=svg`}
            alt={`Kode QR resmi berlogo Poltekimipas untuk /${link.slugUtama}`}
            width={168}
            height={168}
            className="w-40 h-40 bg-white rounded-xl p-1 border border-slate-200"
          />
          <div className="flex flex-wrap justify-center gap-2 w-full">
            <a
              href={`/api/links/${link.id}/qr?format=png&download=1`}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs hover:bg-brand-navy-hover"
            >
              <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
              <span>PNG 1024 px</span>
            </a>
            <a
              href={`/api/links/${link.id}/qr?format=svg&download=1`}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs hover:bg-white/80"
            >
              <DownloadSimple weight="bold" className="w-4 h-4" aria-hidden="true" />
              <span>SVG</span>
            </a>
          </div>
        </div>
      </div>

      {/* Time Range Filter Controls (STAT-01: 7, 30, 90 days, or custom WIB) */}
      <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-ink-secondary mb-2">Rentang Waktu Statistik (WIB)</p>
          <div role="group" aria-label="Pilih rentang waktu statistik" className="flex flex-wrap gap-2">
            {(
              [
                ['7d', '7 Hari'],
                ['30d', '30 Hari'],
                ['90d', '90 Hari'],
                ['custom', 'Rentang Khusus'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={range === val}
                onClick={() => setRange(val)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                  range === val
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-white text-ink-primary border-control-border hover:bg-surface-app'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {range === 'custom' && (
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label htmlFor="stat-from" className="block text-xs font-bold text-ink-secondary mb-1">
                Dari tanggal
              </label>
              <input
                id="stat-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-control-border text-sm"
              />
            </div>
            <div>
              <label htmlFor="stat-to" className="block text-xs font-bold text-ink-secondary mb-1">
                Sampai tanggal
              </label>
              <input
                id="stat-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-control-border text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-8 border border-slate-200/80 text-center text-sm font-semibold text-ink-secondary">
          Memuat data analitik klik...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#B91C1C] p-6 text-sm font-semibold text-[#B91C1C]">
          {error}
        </div>
      ) : stats ? (
        <>
          {/* Summary Metric Row + Daily Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex-1 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
                    <CursorClick weight="duotone" className="w-5 h-5" aria-hidden="true" />
                  </span>
                  {stats.perubahanPersen !== null && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${
                        stats.perubahanPersen >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {stats.perubahanPersen >= 0 ? (
                        <TrendUp weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <TrendDown weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {stats.perubahanPersen >= 0
                        ? `+${stats.perubahanPersen}%`
                        : `${stats.perubahanPersen}%`}
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                    {stats.totalKlikRentang.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs font-semibold text-ink-secondary mt-1">
                    Total Klik pada Rentang Dipilih (Total keseluruhan:{' '}
                    {stats.totalKlikSepanjangWaktu.toLocaleString('id-ID')})
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex-1 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
                    <Users weight="duotone" className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-ink-secondary">Tanpa Simpan IP</span>
                </div>
                <div className="mt-4">
                  <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                    {stats.pengunjungUnik.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs font-semibold text-ink-secondary mt-1">
                    Pengunjung Unik (Hash Harian)
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              <ClicksTrendChart
                title="Grafik Klik Harian (WIB)"
                totalPeriodClicks={stats.totalKlikRentang}
                data={stats.klikHarian}
              />
            </div>
          </div>

          {/* World Map & Country Table (Referensi 1 & 2) */}
          <WorldGeographyCard
            title="Negara Asal Pengunjung"
            countries={stats.negara}
          />

          {/* Device, Browser, OS, Referrer Breakdowns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <BreakdownListCard
              title="Perangkat Pengunjung"
              icon={Devices}
              rows={stats.perangkat}
              total={stats.totalKlikRentang}
            />
            <BreakdownListCard
              title="Sumber Rujukan (Referrer)"
              icon={ShareNetwork}
              rows={stats.referrer}
              total={stats.totalKlikRentang}
            />
            <BreakdownListCard
              title="Peramban (Browser)"
              icon={Browser}
              rows={stats.browser}
              total={stats.totalKlikRentang}
            />
            <BreakdownListCard
              title="Sistem Operasi (OS)"
              icon={Desktop}
              rows={stats.os}
              total={stats.totalKlikRentang}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
