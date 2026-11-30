import { NextRequest, NextResponse } from 'next/server';
import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { db, clicks, links } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { flushClickQueueBatch } from '@/lib/click-processor';
import { getCountryNameId } from '@/lib/countries';

export const dynamic = 'force-dynamic';

function parseDateBoundsWib(range: string, fromParam?: string | null, toParam?: string | null) {
  const now = new Date();
  let days = 30;
  if (range === '7d') days = 7;
  else if (range === '90d') days = 90;

  if (range === 'custom' && fromParam && toParam) {
    const start = new Date(`${fromParam}T00:00:00+07:00`);
    const end = new Date(`${toParam}T23:59:59.999+07:00`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
      const spanMs = Math.max(86400000, end.getTime() - start.getTime());
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - spanMs);
      return { start, end, prevStart, prevEnd };
    }
  }

  const end = now;
  const start = new Date(now.getTime() - (days - 1) * 24 * 3600 * 1000);
  start.setHours(0, 0, 0, 0);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - days * 24 * 3600 * 1000);
  return { start, end, prevStart, prevEnd };
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  await flushClickQueueBatch(250).catch(() => {});

  const [linkRow] = await db
    .select()
    .from(links)
    .where(and(eq(links.id, params.id), isNull(links.dihapusPada)))
    .limit(1);

  if (!linkRow || (linkRow.userId !== ctx.user.id && ctx.user.peran !== 'super_admin')) {
    return NextResponse.json({ error: 'Statistik hanya dapat diakses pemilik tautan dan Super Admin.' }, { status: 403 });
  }

  const range = req.nextUrl.searchParams.get('range') || '30d';
  const fromParam = req.nextUrl.searchParams.get('from');
  const toParam = req.nextUrl.searchParams.get('to');
  const { start, end, prevStart, prevEnd } = parseDateBoundsWib(range, fromParam, toParam);

  const [summaryRow] = await db
    .select({
      totalKlik: sql<number>`count(*)::int`,
      pengunjungUnik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)));

  const [prevSummaryRow] = await db
    .select({
      totalKlik: sql<number>`count(*)::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, prevStart), lte(clicks.waktu, prevEnd)));

  const dailyRows = await db
    .select({
      tanggal: sql<string>`to_char(${clicks.waktu} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`,
      klik: sql<number>`count(*)::int`,
      unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(sql`to_char(${clicks.waktu} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${clicks.waktu} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`);

  const dailyMap = new Map(dailyRows.map((r) => [r.tanggal, r]));
  const klikHarian: Array<{ tanggal: string; label: string; klik: number; unik: number }> = [];
  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime() && klikHarian.length < 370) {
    const shifted = new Date(cursor.getTime() + 7 * 3600 * 1000);
    const key = shifted.toISOString().slice(0, 10);
    if (!klikHarian.some((d) => d.tanggal === key)) {
      const hit = dailyMap.get(key);
      const label = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
      }).format(cursor);
      klikHarian.push({
        tanggal: key,
        label,
        klik: hit?.klik ?? 0,
        unik: hit?.unik ?? 0,
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const perangkatRows = await db
    .select({
      nama: clicks.perangkat,
      klik: sql<number>`count(*)::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(clicks.perangkat)
    .orderBy(sql`count(*) desc`);

  const browserRows = await db
    .select({
      nama: clicks.browser,
      klik: sql<number>`count(*)::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(clicks.browser)
    .orderBy(sql`count(*) desc`)
    .limit(8);

  const osRows = await db
    .select({
      nama: clicks.os,
      klik: sql<number>`count(*)::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(clicks.os)
    .orderBy(sql`count(*) desc`)
    .limit(8);

  const referrerRows = await db
    .select({
      nama: clicks.referrerDomain,
      klik: sql<number>`count(*)::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(clicks.referrerDomain)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  const negaraRows = await db
    .select({
      kode: clicks.negara,
      klik: sql<number>`count(*)::int`,
      unik: sql<number>`count(distinct ${clicks.hashPengunjung})::int`,
    })
    .from(clicks)
    .where(and(eq(clicks.linkId, linkRow.id), gte(clicks.waktu, start), lte(clicks.waktu, end)))
    .groupBy(clicks.negara)
    .orderBy(sql`count(*) desc`);

  const currClicks = summaryRow?.totalKlik ?? 0;
  const prevClicks = prevSummaryRow?.totalKlik ?? 0;
  const perubahanPersen =
    prevClicks > 0 ? Number((((currClicks - prevClicks) / prevClicks) * 100).toFixed(1)) : null;

  return NextResponse.json({
    totalKlikRentang: currClicks,
    totalKlikSepanjangWaktu: linkRow.jumlahKlik,
    pengunjungUnik: summaryRow?.pengunjungUnik ?? 0,
    klikPeriodeSebelumnya: prevClicks,
    perubahanPersen,
    klikHarian,
    perangkat: perangkatRows,
    browser: browserRows,
    os: osRows,
    referrer: referrerRows,
    negara: negaraRows.map((n) => ({
      kode: n.kode,
      nama: getCountryNameId(n.kode),
      klik: n.klik,
      unik: n.unik,
    })),
  });
}
