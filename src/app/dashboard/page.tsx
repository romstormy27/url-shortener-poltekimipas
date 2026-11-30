import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { and, desc, eq, gt, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import {
  LinkSimple,
  CursorClick,
  Users,
  ClockCountdown,
  TrendUp,
  TrendDown,
  Plus,
  ChartBar,
} from '@phosphor-icons/react/dist/ssr';
import { db, clicks, links, slugs } from '@/db';
import { requirePageUser } from '@/lib/auth';
import { countUserActiveLinks } from '@/lib/slug-service';
import { flushClickQueueBatch } from '@/lib/click-processor';
import { getCountryNameId } from '@/lib/countries';
import { formatWibDateTime } from '@/lib/time';
import { WorldGeographyCard } from '@/components/analytics/WorldGeographyCard';
import { ClicksTrendChart } from '@/components/analytics/ClicksTrendChart';

export const metadata: Metadata = {
  title: 'Dashboard Ringkasan',
};

export const dynamic = 'force-dynamic';

export default async function DashboardOverviewPage() {
  const ctx = await requirePageUser();
  await flushClickQueueBatch(200).catch(() => {});

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 3600 * 1000);
  thirtyDaysAgo.setHours(0, 0, 0, 0);
  const prevThirtyStart = new Date(thirtyDaysAgo.getTime() - 30 * 24 * 3600 * 1000);
  const prevThirtyEnd = new Date(thirtyDaysAgo.getTime() - 1);
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 3600 * 1000);

  const userLinks = await db
    .select()
    .from(links)
    .where(and(eq(links.userId, ctx.user.id), isNull(links.dihapusPada)));

  const linkIds = userLinks.map((l) => l.id);
  const activeCount = await countUserActiveLinks(ctx.user.id);
  const quotaFull = activeCount >= ctx.user.kuota;

  let clicks30d = 0;
  let unique30d = 0;
  let prevClicks30d = 0;
  let dailySeries: Array<{ tanggal: string; label: string; klik: number; unik: number }> = [];
  let countryStats: Array<{ kode: string; nama: string; klik: number; unik: number }> = [];

  if (linkIds.length > 0) {
    const [currAgg] = await db
      .select({
        klik: sql<number>`count(*)::int`,
        unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
      })
      .from(clicks)
      .where(and(inArray(clicks.linkId, linkIds), gte(clicks.waktu, thirtyDaysAgo)));

    const [prevAgg] = await db
      .select({
        klik: sql<number>`count(*)::int`,
      })
      .from(clicks)
      .where(
        and(
          inArray(clicks.linkId, linkIds),
          gte(clicks.waktu, prevThirtyStart),
          lte(clicks.waktu, prevThirtyEnd)
        )
      );

    clicks30d = currAgg?.klik ?? 0;
    unique30d = currAgg?.unik ?? 0;
    prevClicks30d = prevAgg?.klik ?? 0;

    const dailyRows = await db
      .select({
        tanggal: sql<string>`to_char(${clicks.waktu} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`,
        klik: sql<number>`count(*)::int`,
        unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
      })
      .from(clicks)
      .where(and(inArray(clicks.linkId, linkIds), gte(clicks.waktu, thirtyDaysAgo)))
      .groupBy(sql`to_char(${clicks.waktu} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`);

    const dailyMap = new Map(dailyRows.map((r) => [r.tanggal, r]));
    const cursor = new Date(thirtyDaysAgo.getTime());
    while (cursor.getTime() <= now.getTime()) {
      const shifted = new Date(cursor.getTime() + 7 * 3600 * 1000);
      const key = shifted.toISOString().slice(0, 10);
      if (!dailySeries.some((d) => d.tanggal === key)) {
        const hit = dailyMap.get(key);
        const label = new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: '2-digit',
          month: 'short',
        }).format(cursor);
        dailySeries.push({
          tanggal: key,
          label,
          klik: hit?.klik ?? 0,
          unik: hit?.unik ?? 0,
        });
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const countryRows = await db
      .select({
        kode: clicks.negara,
        klik: sql<number>`count(*)::int`,
        unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
      })
      .from(clicks)
      .where(and(inArray(clicks.linkId, linkIds), gte(clicks.waktu, thirtyDaysAgo)))
      .groupBy(clicks.negara)
      .orderBy(sql`count(*) desc`);

    countryStats = countryRows.map((c) => ({
      kode: c.kode,
      nama: getCountryNameId(c.kode),
      klik: c.klik,
      unik: c.unik,
    }));
  }

  const deltaPercent =
    prevClicks30d > 0
      ? Number((((clicks30d - prevClicks30d) / prevClicks30d) * 100).toFixed(1))
      : null;

  const primarySlugRows =
    linkIds.length > 0
      ? await db
          .select()
          .from(slugs)
          .where(and(inArray(slugs.linkId, linkIds), eq(slugs.jenis, 'utama')))
      : [];
  const slugMap = new Map(primarySlugRows.map((s) => [s.linkId, s.slug]));

  const top5Links = [...userLinks]
    .sort((a, b) => b.jumlahKlik - a.jumlahKlik)
    .slice(0, 5);

  const expiringSoonLinks = userLinks
    .filter(
      (l) =>
        l.status === 'aktif' &&
        l.kedaluwarsaPada &&
        l.kedaluwarsaPada.getTime() > now.getTime() &&
        l.kedaluwarsaPada.getTime() <= fourteenDaysAhead.getTime()
    )
    .sort((a, b) => (a.kedaluwarsaPada!.getTime() - b.kedaluwarsaPada!.getTime()))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Ringkasan Tautan Saya</h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Pantau pemakaian kuota link aktif, performa klik 30 hari terakhir, dan masa berlaku tautan.
          </p>
        </div>

        {!quotaFull && (
          <Link
            href="/dashboard/link/buat"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-navy-hover shrink-0"
          >
            <Plus weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Buat Tautan Pendek</span>
          </Link>
        )}
      </div>

      {/* Top Geography Card matching Referensi 1 & 2 */}
      <WorldGeographyCard
        title="Geografi Kunjungan Tautan (30 Hari Terakhir)"
        countries={countryStats}
      />

      {/* Middle Section matching Referensi 1: Left Smooth Spline Chart + Right 2x2 Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ClicksTrendChart
            title="Total Klik Harian · 30 Hari (WIB)"
            totalPeriodClicks={clicks30d}
            data={dailySeries}
          />
        </div>

        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Metric 1: Active Links & Quota */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
                <LinkSimple weight="duotone" className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-ink-secondary tabular-nums">
                {Math.round((activeCount / Math.max(1, ctx.user.kuota)) * 100)}% kuota
              </span>
            </div>
            <div className="mt-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-ink-primary tabular-nums">
                {activeCount}{' '}
                <span className="text-base font-semibold text-ink-secondary">
                  / {ctx.user.kuota}
                </span>
              </p>
              <p className="text-xs font-semibold text-ink-secondary mt-1">
                Link Aktif Terpakai
              </p>
            </div>
          </div>

          {/* Metric 2: 30-day Clicks + Real Delta */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
                <CursorClick weight="duotone" className="w-5 h-5" aria-hidden="true" />
              </span>
              {deltaPercent !== null ? (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${
                    deltaPercent >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                  }`}
                >
                  {deltaPercent >= 0 ? (
                    <TrendUp weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <TrendDown weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {deltaPercent >= 0 ? `+${deltaPercent}%` : `${deltaPercent}%`}
                </span>
              ) : (
                <span className="text-xs font-semibold text-ink-secondary">30 hari awal</span>
              )}
            </div>
            <div className="mt-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-ink-primary tabular-nums">
                {clicks30d.toLocaleString('id-ID')}
              </p>
              <p className="text-xs font-semibold text-ink-secondary mt-1">
                Klik 30 Hari Terakhir
              </p>
            </div>
          </div>

          {/* Metric 3: Unique Visitors 30d */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
                <Users weight="duotone" className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-ink-secondary">Hash Harian</span>
            </div>
            <div className="mt-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-ink-primary tabular-nums">
                {unique30d.toLocaleString('id-ID')}
              </p>
              <p className="text-xs font-semibold text-ink-secondary mt-1">
                Pengunjung Unik (30 Hari)
              </p>
            </div>
          </div>

          {/* Metric 4: Expiring Soon */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#92400E] inline-flex items-center justify-center">
                <ClockCountdown weight="duotone" className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-ink-secondary">14 hari ke depan</span>
            </div>
            <div className="mt-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-ink-primary tabular-nums">
                {expiringSoonLinks.length}
              </p>
              <p className="text-xs font-semibold text-ink-secondary mt-1">
                Segera Kedaluwarsa
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Top 5 Links & Expiring Soon (STAT-03) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base sm:text-lg font-bold text-ink-primary">5 Tautan Teratas</h2>
            <Link
              href="/dashboard/link"
              className="text-xs font-bold text-brand-navy hover:underline py-1 px-2"
            >
              Lihat Semua Link
            </Link>
          </div>

          {top5Links.length === 0 ? (
            <div className="rounded-xl bg-surface-app p-5 text-center space-y-2">
              <p className="text-sm font-bold text-ink-primary">Belum ada tautan yang dibuat</p>
              <p className="text-xs text-ink-secondary">
                Buat tautan pendek pertama Anda untuk mulai membagikan alamat resmi s.poltekimipas.ac.id.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {top5Links.map((item) => {
                const s = slugMap.get(item.id) || '';
                return (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/link/${item.id}`}
                        className="font-mono text-sm font-bold text-brand-navy hover:underline block truncate"
                      >
                        /{s}
                      </Link>
                      <p className="text-xs text-ink-secondary truncate">
                        {item.judul || item.urlTujuan}
                      </p>
                    </div>
                    <Link
                      href={`/dashboard/link/${item.id}`}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-app text-xs font-bold text-ink-primary hover:bg-brand-navy-tint shrink-0 tabular-nums"
                    >
                      <ChartBar weight="bold" className="w-4 h-4 text-brand-navy" aria-hidden="true" />
                      <span>{item.jumlahKlik.toLocaleString('id-ID')} klik</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base sm:text-lg font-bold text-ink-primary">
              Tautan yang Akan Kedaluwarsa
            </h2>
            <span className="text-xs font-semibold text-ink-secondary">Dalam 14 hari</span>
          </div>

          {expiringSoonLinks.length === 0 ? (
            <div className="rounded-xl bg-surface-app p-5 text-center space-y-1">
              <p className="text-sm font-bold text-ink-primary">
                Tidak ada tautan yang akan kedaluwarsa dalam 14 hari ke depan
              </p>
              <p className="text-xs text-ink-secondary">
                Sistem otomatis mengirim pengingat ke lonceng notifikasi 7 hari dan 1 hari sebelum masa berlaku habis.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {expiringSoonLinks.map((item) => {
                const s = slugMap.get(item.id) || '';
                return (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/link/${item.id}/edit`}
                        className="font-mono text-sm font-bold text-brand-navy hover:underline block truncate"
                      >
                        /{s}
                      </Link>
                      <p className="text-xs text-ink-secondary truncate">
                        Berakhir: {formatWibDateTime(item.kedaluwarsaPada)}
                      </p>
                    </div>
                    <Link
                      href={`/dashboard/link/${item.id}/edit`}
                      className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded-lg border border-control-border text-xs font-bold text-ink-primary hover:bg-surface-app shrink-0"
                    >
                      Perpanjang
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
