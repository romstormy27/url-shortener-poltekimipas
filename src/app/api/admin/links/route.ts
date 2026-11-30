import { NextRequest, NextResponse } from 'next/server';
import { desc, eq, inArray, isNull } from 'drizzle-orm';
import { db, links, slugs, users } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { computeEffectiveLinkState } from '@/lib/slug-service';
import { invalidateLinkCache } from '@/lib/redis';
import { recordAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const statusFilter = req.nextUrl.searchParams.get('status') || 'semua';

  const rows = await db
    .select({
      link: links,
      owner: {
        id: users.id,
        nama: users.nama,
        nip: users.nip,
        email: users.email,
        unitKerja: users.unitKerja,
      },
    })
    .from(links)
    .innerJoin(users, eq(links.userId, users.id))
    .where(isNull(links.dihapusPada))
    .orderBy(desc(links.dibuat));

  const linkIds = rows.map((r) => r.link.id);
  const allSlugs =
    linkIds.length > 0 ? await db.select().from(slugs).where(inArray(slugs.linkId, linkIds)) : [];
  const slugMap = new Map<string, { utama: string; aliases: string[] }>();
  for (const s of allSlugs) {
    const entry = slugMap.get(s.linkId) || { utama: '', aliases: [] };
    if (s.jenis === 'utama') entry.utama = s.slug;
    else entry.aliases.push(s.slug);
    slugMap.set(s.linkId, entry);
  }

  const items = rows
    .map(({ link, owner }) => {
      const s = slugMap.get(link.id) || { utama: '', aliases: [] };
      const statusEfektif = computeEffectiveLinkState(link);
      return {
        id: link.id,
        slugUtama: s.utama,
        aliases: s.aliases,
        urlTujuan: link.urlTujuan,
        judul: link.judul,
        statusDb: link.status,
        statusEfektif,
        jumlahKlik: link.jumlahKlik,
        diblokirAlasan: link.diblokirAlasan,
        dibuat: link.dibuat.toISOString(),
        pemilik: owner,
      };
    })
    .filter((item) => {
      if (statusFilter !== 'semua' && item.statusEfektif !== statusFilter) return false;
      if (!q) return true;
      return (
        item.slugUtama.toLowerCase().includes(q) ||
        item.urlTujuan.toLowerCase().includes(q) ||
        (item.judul && item.judul.toLowerCase().includes(q)) ||
        item.pemilik.nama.toLowerCase().includes(q) ||
        (item.pemilik.nip && item.pemilik.nip.includes(q)) ||
        (item.pemilik.email && item.pemilik.email.toLowerCase().includes(q)) ||
        (item.pemilik.unitKerja && item.pemilik.unitKerja.toLowerCase().includes(q))
      );
    });

  return NextResponse.json({ items });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  let body: {
    linkId?: string;
    action?: 'block' | 'unblock' | 'deactivate' | 'activate';
    alasan?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  if (!body.linkId || !body.action) {
    return NextResponse.json({ error: 'Parameter tindakan tidak lengkap.' }, { status: 400 });
  }

  const [targetLink] = await db.select().from(links).where(eq(links.id, body.linkId)).limit(1);
  if (!targetLink || targetLink.dihapusPada) {
    return NextResponse.json({ error: 'Tautan tidak ditemukan.' }, { status: 404 });
  }

  const linkSlugs = await db.select().from(slugs).where(eq(slugs.linkId, targetLink.id));
  const primarySlug = linkSlugs.find((s) => s.jenis === 'utama')?.slug || '';
  const ip = getClientIp(req);

  if (body.action === 'block') {
    const alasan = String(body.alasan || '').trim();
    if (!alasan) {
      return NextResponse.json(
        { error: 'Alasan pemblokiran wajib diisi agar pemilik tautan dan log audit jelas.' },
        { status: 400 }
      );
    }

    await db
      .update(links)
      .set({
        status: 'diblokir',
        diblokirAlasan: alasan,
        diubah: new Date(),
      })
      .where(eq(links.id, targetLink.id));

    await invalidateLinkCache(
      linkSlugs.map((s) => s.slug),
      targetLink.id
    );

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'BLOKIR_LINK',
      target: `/${primarySlug}`,
      detail: { linkId: targetLink.id, alasan },
      ip,
    });

    await createNotification({
      userId: targetLink.userId,
      jenis: 'link_diblokir',
      linkId: targetLink.id,
      pesan: `Tautan /${primarySlug} diblokir oleh Super Admin Unit TIK. Alasan: ${alasan}`,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'unblock') {
    await db
      .update(links)
      .set({
        status: 'aktif',
        diblokirAlasan: null,
        safeBrowsingStatus: 'aman',
        diubah: new Date(),
      })
      .where(eq(links.id, targetLink.id));

    await invalidateLinkCache(
      linkSlugs.map((s) => s.slug),
      targetLink.id
    );

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'BUKA_BLOKIR_LINK',
      target: `/${primarySlug}`,
      detail: { linkId: targetLink.id, catatan: body.alasan || null },
      ip,
    });

    return NextResponse.json({ ok: true });
  }

  const nextStatus = body.action === 'deactivate' ? 'nonaktif' : 'aktif';
  await db
    .update(links)
    .set({ status: nextStatus, diubah: new Date() })
    .where(eq(links.id, targetLink.id));

  await invalidateLinkCache(
    linkSlugs.map((s) => s.slug),
    targetLink.id
  );

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: nextStatus === 'nonaktif' ? 'NONAKTIFKAN_LINK_ADMIN' : 'AKTIFKAN_LINK_ADMIN',
    target: `/${primarySlug}`,
    detail: { linkId: targetLink.id },
    ip,
  });

  return NextResponse.json({ ok: true });
}
