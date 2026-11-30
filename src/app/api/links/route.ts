import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db, links, slugs } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { verifyCsrfOrigin } from '@/lib/request-ip';
import {
  allocateAutoSlug,
  computeEffectiveLinkState,
  countUserActiveLinks,
  validateCustomSlug,
} from '@/lib/slug-service';
import { validateDestinationUrl } from '@/lib/url-safety';
import { parseWibInputToDate } from '@/lib/time';
import { buildShortUrl } from '@/lib/qr';
import { maybeNotifyQuota90Percent } from '@/lib/notifications';
import { flushClickQueueBatch } from '@/lib/click-processor';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  await flushClickQueueBatch(100).catch(() => {});

  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const statusFilter = req.nextUrl.searchParams.get('status') || 'semua';
  const sort = req.nextUrl.searchParams.get('sort') || 'terbaru';

  const userLinks = await db
    .select()
    .from(links)
    .where(and(eq(links.userId, ctx.user.id), isNull(links.dihapusPada)))
    .orderBy(
      sort === 'klik_terbanyak'
        ? desc(links.jumlahKlik)
        : sort === 'segera_kedaluwarsa'
        ? asc(sql`COALESCE(${links.kedaluwarsaPada}, '9999-12-31'::timestamptz)`)
        : desc(links.dibuat)
    );

  const linkIds = userLinks.map((l) => l.id);
  const allSlugs =
    linkIds.length > 0
      ? await db.select().from(slugs).where(inArray(slugs.linkId, linkIds))
      : [];

  const slugsByLink = new Map<string, { utama: string; aliases: string[] }>();
  for (const s of allSlugs) {
    const entry = slugsByLink.get(s.linkId) || { utama: '', aliases: [] };
    if (s.jenis === 'utama') entry.utama = s.slug;
    else entry.aliases.push(s.slug);
    slugsByLink.set(s.linkId, entry);
  }

  const enriched = userLinks
    .map((l) => {
      const slugInfo = slugsByLink.get(l.id) || { utama: '', aliases: [] };
      const effectiveStatus = computeEffectiveLinkState(l);
      return {
        id: l.id,
        slugUtama: slugInfo.utama,
        aliases: slugInfo.aliases,
        shortUrl: buildShortUrl(slugInfo.utama),
        urlTujuan: l.urlTujuan,
        judul: l.judul,
        statusEfektif: effectiveStatus,
        statusDb: l.status,
        kedaluwarsaPada: l.kedaluwarsaPada ? l.kedaluwarsaPada.toISOString() : null,
        batasKlik: l.batasKlik,
        jumlahKlik: l.jumlahKlik,
        diblokirAlasan: l.diblokirAlasan,
        safeBrowsingStatus: l.safeBrowsingStatus,
        dibuat: l.dibuat.toISOString(),
        diubah: l.diubah.toISOString(),
      };
    })
    .filter((item) => {
      if (statusFilter !== 'semua' && item.statusEfektif !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.slugUtama.toLowerCase().includes(q) ||
        item.aliases.some((a) => a.toLowerCase().includes(q)) ||
        (item.judul && item.judul.toLowerCase().includes(q)) ||
        item.urlTujuan.toLowerCase().includes(q)
      );
    });

  const activeUsed = await countUserActiveLinks(ctx.user.id);

  return NextResponse.json({
    items: enriched,
    quota: {
      terpakai: activeUsed,
      batas: ctx.user.kuota,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  // Rate limit: 60 link creations per hour per user per NFR.
  const rl = await checkRateLimit(`create-link:${ctx.user.id}`, 60, 3600);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Batas pembuatan 60 tautan per jam telah tercapai. Silakan tunggu sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const activeCount = await countUserActiveLinks(ctx.user.id);
  if (activeCount >= ctx.user.kuota) {
    return NextResponse.json(
      {
        error: `Kuota link aktif Anda telah penuh (${activeCount} dari ${ctx.user.kuota}). Nonaktifkan atau hapus link yang sudah selesai digunakan.`,
      },
      { status: 403 }
    );
  }

  let body: {
    urlTujuan?: string;
    slug?: string;
    judul?: string;
    kedaluwarsaPada?: string | null;
    batasKlik?: number | string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || undefined;
  const safety = await validateDestinationUrl(String(body.urlTujuan || ''), host);
  if (!safety.valid || !safety.normalizedUrl) {
    return NextResponse.json({ error: safety.error }, { status: 400 });
  }

  let finalSlug: string;
  if (body.slug && body.slug.trim()) {
    const slugValidation = await validateCustomSlug(body.slug);
    if (!slugValidation.valid || !slugValidation.normalized) {
      return NextResponse.json({ error: slugValidation.error }, { status: 400 });
    }
    finalSlug = slugValidation.normalized;
  } else {
    finalSlug = await allocateAutoSlug();
  }

  let expiryDate: Date | null = null;
  if (body.kedaluwarsaPada) {
    expiryDate = parseWibInputToDate(body.kedaluwarsaPada);
    if (!expiryDate || expiryDate.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: 'Tanggal kedaluwarsa harus berada di waktu mendatang (WIB).' },
        { status: 400 }
      );
    }
  }

  let clickCap: number | null = null;
  if (body.batasKlik !== undefined && body.batasKlik !== null && String(body.batasKlik).trim() !== '') {
    const parsedCap = Number(body.batasKlik);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 100000000) {
      return NextResponse.json(
        { error: 'Batas klik harus berupa angka bulat minimal 1.' },
        { status: 400 }
      );
    }
    clickCap = parsedCap;
  }

  const judulClean = body.judul?.trim() ? body.judul.trim().slice(0, 255) : null;
  const recheckAt =
    safety.safeBrowsingStatus === 'pending_recheck'
      ? new Date(Date.now() + 15 * 60 * 1000)
      : null;

  const [created] = await db
    .insert(links)
    .values({
      userId: ctx.user.id,
      urlTujuan: safety.normalizedUrl,
      judul: judulClean,
      status: 'aktif',
      kedaluwarsaPada: expiryDate,
      batasKlik: clickCap,
      safeBrowsingStatus: safety.safeBrowsingStatus || 'aman',
      recheckPada: recheckAt,
    })
    .returning();

  await db.insert(slugs).values({
    slug: finalSlug,
    linkId: created.id,
    jenis: 'utama',
    pensiun: false,
  });

  const newActiveCount = activeCount + 1;
  await maybeNotifyQuota90Percent(ctx.user.id, newActiveCount, ctx.user.kuota);

  return NextResponse.json(
    {
      ok: true,
      link: {
        id: created.id,
        slugUtama: finalSlug,
        shortUrl: buildShortUrl(finalSlug),
        urlTujuan: created.urlTujuan,
        judul: created.judul,
      },
    },
    { status: 201 }
  );
}
