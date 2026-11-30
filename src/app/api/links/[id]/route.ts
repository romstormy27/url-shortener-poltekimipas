import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNull } from 'drizzle-orm';
import { db, links, slugs, users } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { invalidateLinkCache } from '@/lib/redis';
import { verifyCsrfOrigin } from '@/lib/request-ip';
import {
  computeEffectiveLinkState,
  countUserActiveLinks,
  validateCustomSlug,
} from '@/lib/slug-service';
import { validateDestinationUrl } from '@/lib/url-safety';
import { parseWibInputToDate } from '@/lib/time';
import { buildShortUrl } from '@/lib/qr';
import { maybeNotifyQuota90Percent } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

async function loadLinkAuthorized(linkId: string, userId: string, peran: string) {
  const [linkRow] = await db
    .select()
    .from(links)
    .where(and(eq(links.id, linkId), isNull(links.dihapusPada)))
    .limit(1);

  if (!linkRow) return null;
  if (linkRow.userId !== userId && peran !== 'super_admin') return null;

  const linkSlugs = await db.select().from(slugs).where(eq(slugs.linkId, linkRow.id));
  return { linkRow, linkSlugs };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  const found = await loadLinkAuthorized(params.id, ctx.user.id, ctx.user.peran);
  if (!found) {
    return NextResponse.json({ error: 'Tautan tidak ditemukan atau akses ditolak.' }, { status: 404 });
  }

  const { linkRow, linkSlugs } = found;
  const utama = linkSlugs.find((s) => s.jenis === 'utama')?.slug || '';
  const aliases = linkSlugs.filter((s) => s.jenis === 'alias').map((s) => s.slug);

  return NextResponse.json({
    id: linkRow.id,
    userId: linkRow.userId,
    slugUtama: utama,
    aliases,
    shortUrl: buildShortUrl(utama),
    urlTujuan: linkRow.urlTujuan,
    judul: linkRow.judul,
    statusDb: linkRow.status,
    statusEfektif: computeEffectiveLinkState(linkRow),
    kedaluwarsaPada: linkRow.kedaluwarsaPada ? linkRow.kedaluwarsaPada.toISOString() : null,
    batasKlik: linkRow.batasKlik,
    jumlahKlik: linkRow.jumlahKlik,
    diblokirAlasan: linkRow.diblokirAlasan,
    dibuat: linkRow.dibuat.toISOString(),
    diubah: linkRow.diubah.toISOString(),
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  const found = await loadLinkAuthorized(params.id, ctx.user.id, ctx.user.peran);
  if (!found) {
    return NextResponse.json({ error: 'Tautan tidak ditemukan atau akses ditolak.' }, { status: 404 });
  }

  const { linkRow, linkSlugs } = found;
  if (linkRow.status === 'diblokir') {
    return NextResponse.json(
      { error: 'Tautan yang sedang diblokir hanya dapat dibuka blokirnya melalui menu Super Admin.' },
      { status: 403 }
    );
  }

  let body: {
    urlTujuan?: string;
    judul?: string | null;
    kedaluwarsaPada?: string | null;
    batasKlik?: number | string | null;
    slug?: string;
    status?: 'aktif' | 'nonaktif';
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  let nextUrl = linkRow.urlTujuan;
  let nextSbStatus = linkRow.safeBrowsingStatus;
  let nextRecheckAt = linkRow.recheckPada;

  if (body.urlTujuan !== undefined && body.urlTujuan.trim() !== linkRow.urlTujuan) {
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || undefined;
    const safety = await validateDestinationUrl(body.urlTujuan, host);
    if (!safety.valid || !safety.normalizedUrl) {
      return NextResponse.json({ error: safety.error }, { status: 400 });
    }
    nextUrl = safety.normalizedUrl;
    nextSbStatus = safety.safeBrowsingStatus || 'aman';
    nextRecheckAt =
      nextSbStatus === 'pending_recheck' ? new Date(Date.now() + 15 * 60 * 1000) : null;
  }

  const nextStatus = body.status ?? (linkRow.status as 'aktif' | 'nonaktif');
  if (nextStatus !== 'aktif' && nextStatus !== 'nonaktif') {
    return NextResponse.json({ error: 'Status tautan tidak valid.' }, { status: 400 });
  }

  let nextExpiry = linkRow.kedaluwarsaPada;
  if (body.kedaluwarsaPada !== undefined) {
    if (!body.kedaluwarsaPada) {
      nextExpiry = null;
    } else {
      const parsed = parseWibInputToDate(body.kedaluwarsaPada);
      if (!parsed) {
        return NextResponse.json({ error: 'Format tanggal kedaluwarsa tidak valid.' }, { status: 400 });
      }
      nextExpiry = parsed;
    }
  }

  let nextClickCap = linkRow.batasKlik;
  if (body.batasKlik !== undefined) {
    if (body.batasKlik === null || String(body.batasKlik).trim() === '') {
      nextClickCap = null;
    } else {
      const parsedCap = Number(body.batasKlik);
      if (!Number.isInteger(parsedCap) || parsedCap < 1) {
        return NextResponse.json({ error: 'Batas klik harus angka bulat minimal 1.' }, { status: 400 });
      }
      nextClickCap = parsedCap;
    }
  }

  // Enforce LINK-08: reactivating, extending expiry, or raising click limit is rejected when owner's quota is full.
  const prevState = computeEffectiveLinkState(linkRow);
  const nextState = computeEffectiveLinkState({
    status: nextStatus,
    dihapusPada: null,
    kedaluwarsaPada: nextExpiry,
    batasKlik: nextClickCap,
    jumlahKlik: linkRow.jumlahKlik,
  });

  const [owner] = await db.select().from(users).where(eq(users.id, linkRow.userId)).limit(1);
  const ownerQuota = owner?.kuota ?? ctx.user.kuota;

  if (prevState !== 'aktif' && nextState === 'aktif') {
    const currentActive = await countUserActiveLinks(linkRow.userId, linkRow.id);
    if (currentActive >= ownerQuota) {
      return NextResponse.json(
        {
          error: `Tidak dapat mengaktifkan kembali atau memperpanjang tautan karena kuota link aktif penuh (${currentActive} dari ${ownerQuota}).`,
        },
        { status: 403 }
      );
    }
  }

  const currentPrimary = linkSlugs.find((s) => s.jenis === 'utama')?.slug || '';
  let updatedPrimarySlug = currentPrimary;

  if (body.slug !== undefined && body.slug.trim().toLowerCase() !== currentPrimary) {
    const slugCheck = await validateCustomSlug(body.slug);
    if (!slugCheck.valid || !slugCheck.normalized) {
      return NextResponse.json({ error: slugCheck.error }, { status: 400 });
    }
    updatedPrimarySlug = slugCheck.normalized;

    // Demote old primary slug to active alias (LINK-07).
    await db
      .update(slugs)
      .set({ jenis: 'alias' })
      .where(and(eq(slugs.linkId, linkRow.id), eq(slugs.jenis, 'utama')));

    await db.insert(slugs).values({
      slug: updatedPrimarySlug,
      linkId: linkRow.id,
      jenis: 'utama',
      pensiun: false,
    });
  }

  const nextJudul =
    body.judul !== undefined ? (body.judul?.trim() ? body.judul.trim().slice(0, 255) : null) : linkRow.judul;

  await db
    .update(links)
    .set({
      urlTujuan: nextUrl,
      judul: nextJudul,
      status: nextStatus,
      kedaluwarsaPada: nextExpiry,
      batasKlik: nextClickCap,
      safeBrowsingStatus: nextSbStatus,
      recheckPada: nextRecheckAt,
      notifikasiKedaluwarsaTerkirim:
        nextExpiry && nextExpiry.getTime() > Date.now() ? false : linkRow.notifikasiKedaluwarsaTerkirim,
      diubah: new Date(),
    })
    .where(eq(links.id, linkRow.id));

  const allSlugNames = [...linkSlugs.map((s) => s.slug), updatedPrimarySlug];
  await invalidateLinkCache(allSlugNames, linkRow.id);

  if (nextState === 'aktif') {
    const activeCountAfter = await countUserActiveLinks(linkRow.userId);
    await maybeNotifyQuota90Percent(linkRow.userId, activeCountAfter, ownerQuota);
  }

  return NextResponse.json({
    ok: true,
    slugUtama: updatedPrimarySlug,
    shortUrl: buildShortUrl(updatedPrimarySlug),
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  const found = await loadLinkAuthorized(params.id, ctx.user.id, ctx.user.peran);
  if (!found) {
    return NextResponse.json({ error: 'Tautan tidak ditemukan atau akses ditolak.' }, { status: 404 });
  }

  const { linkRow, linkSlugs } = found;
  const now = new Date();

  // Soft delete link and permanently retire its primary & alias slugs (LINK-09).
  await db
    .update(links)
    .set({
      status: 'dihapus',
      dihapusPada: now,
      diubah: now,
    })
    .where(eq(links.id, linkRow.id));

  await db
    .update(slugs)
    .set({ pensiun: true })
    .where(eq(slugs.linkId, linkRow.id));

  await invalidateLinkCache(
    linkSlugs.map((s) => s.slug),
    linkRow.id
  );

  return NextResponse.json({ ok: true });
}
