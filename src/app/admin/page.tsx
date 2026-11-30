import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { and, desc, eq, gt, gte, isNull, lt, or, sql } from 'drizzle-orm';
import {
  UsersThree,
  LinkSimple,
  CursorClick,
  Prohibit,
  FileXls,
  GearSix,
} from '@phosphor-icons/react/dist/ssr';
import { db, auditLogs, clicks, links, users } from '@/db';
import { requirePageSuperAdmin } from '@/lib/auth';
import { flushClickQueueBatch } from '@/lib/click-processor';
import { getCountryNameId } from '@/lib/countries';
import { formatWibDateTime } from '@/lib/time';
import { WorldGeographyCard } from '@/components/analytics/WorldGeographyCard';

export const metadata: Metadata = {
  title: 'Ringkasan Panel Super Admin',
};

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  await requirePageSuperAdmin();
  await flushClickQueueBatch(250).catch(() => {});

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);

  const [
    [accountStats],
    [activeLinkRow],
    [blockedLinkRow],
    [clicks30dRow],
    countryRows,
    recentLogs,
  ] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        perorangan: sql<number>`count(*) filter (where ${users.tipe} = 'perorangan')::int`,
        unit: sql<number>`count(*) filter (where ${users.tipe} = 'unit')::int`,
      })
      .from(users),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(links)
      .where(
        and(
          isNull(links.dihapusPada),
          eq(links.status, 'aktif'),
          or(isNull(links.kedaluwarsaPada), gt(links.kedaluwarsaPada, now)),
          or(isNull(links.batasKlik), lt(links.jumlahKlik, links.batasKlik))
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(links)
      .where(and(isNull(links.dihapusPada), eq(links.status, 'diblokir'))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(clicks)
      .where(gte(clicks.waktu, thirtyDaysAgo)),
    db
      .select({
        kode: clicks.negara,
        klik: sql<number>`count(*)::int`,
        unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
      })
      .from(clicks)
      .where(gte(clicks.waktu, thirtyDaysAgo))
      .groupBy(clicks.negara)
      .orderBy(sql`count(*) desc`),
    db
      .select({
        log: auditLogs,
        aktorNama: users.nama,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.aktorId, users.id))
      .orderBy(desc(auditLogs.waktu))
      .limit(8),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">
            Ringkasan Kendali Super Admin
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Pemantauan menyeluruh akun sivitas, tautan aktif kampus, dan keamanan domain s.poltekimipas.ac.id.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/akun/impor"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-navy text-white font-bold text-xs sm:text-sm hover:bg-brand-navy-hover"
          >
            <FileXls weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Impor Akun (.xlsx)</span>
          </Link>
          <Link
            href="/admin/pengaturan"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-control-border bg-white text-ink-primary font-bold text-xs sm:text-sm hover:bg-surface-app"
          >
            <GearSix weight="bold" className="w-4 h-4" aria-hidden="true" />
            <span>Pengaturan Sistem</span>
          </Link>
        </div>
      </div>

      {/* Summary Metric Cards per PRD Panel Super Admin */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 space-y-3">
          <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
            <UsersThree weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
              {(accountStats?.total ?? 0).toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-semibold text-ink-secondary mt-1">
              Total Akun ({accountStats?.perorangan ?? 0} pegawai · {accountStats?.unit ?? 0} unit)
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 space-y-3">
          <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
            <LinkSimple weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
              {(activeLinkRow?.count ?? 0).toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-semibold text-ink-secondary mt-1">
              Tautan Aktif Seluruh Kampus
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 space-y-3">
          <span className="w-10 h-10 rounded-xl bg-brand-navy-tint text-brand-navy inline-flex items-center justify-center">
            <CursorClick weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
              {(clicks30dRow?.count ?? 0).toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-semibold text-ink-secondary mt-1">
              Total Klik Kampus (30 Hari)
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 space-y-3">
          <span className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B91C1C] inline-flex items-center justify-center">
            <Prohibit weight="duotone" className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
              {(blockedLinkRow?.count ?? 0).toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-semibold text-ink-secondary mt-1">
              Tautan Diblokir Keamanan
            </p>
          </div>
        </div>
      </div>

      {/* Campus-Wide Geography Map */}
      <WorldGeographyCard
        title="Peta Kunjungan Seluruh Tautan Kampus (30 Hari)"
        countries={countryRows.map((c) => ({
          kode: c.kode,
          nama: getCountryNameId(c.kode),
          klik: c.klik,
          unik: c.unik,
        }))}
      />

      {/* Recent Audit Events */}
      <section className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-base sm:text-lg font-bold text-ink-primary">
            Jejak Audit Terbaru
          </h2>
          <Link
            href="/admin/audit-log"
            className="text-xs font-bold text-brand-navy hover:underline py-1 px-2"
          >
            Buka Semua Log Audit
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-ink-secondary bg-surface-app rounded-xl p-4">
            Belum ada catatan aktivitas administratif.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-app text-xs font-bold text-ink-secondary">
                  <th className="py-2.5 px-3 rounded-l-xl">Waktu (WIB)</th>
                  <th className="py-2.5 px-3">Pelaku</th>
                  <th className="py-2.5 px-3">Aksi</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-3 rounded-r-xl">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentLogs.map(({ log, aktorNama }) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-3 text-xs text-ink-secondary whitespace-nowrap">
                      {formatWibDateTime(log.waktu)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-ink-primary">
                      {aktorNama || 'Sistem / Publik'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-brand-navy">
                      {log.aksi}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary">
                      {log.target || '-'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary">
                      {log.ip || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
