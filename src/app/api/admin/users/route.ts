import { NextRequest, NextResponse } from 'next/server';
import { desc, eq, sql } from 'drizzle-orm';
import { db, links, users } from '@/db';
import {
  getDefaultPasswordPlaintext,
  getDefaultQuotas,
  getOnboardingRedirectPath,
  getSessionContext,
  hashPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const tipe = req.nextUrl.searchParams.get('tipe') || 'semua';
  const status = req.nextUrl.searchParams.get('status') || 'semua';

  const allUsers = await db.select().from(users).orderBy(desc(users.dibuatPada));
  const linkCounts = await db
    .select({
      userId: links.userId,
      aktif: sql<number>`count(*) filter (where ${links.dihapusPada} is null and ${links.status} = 'aktif' and (${links.kedaluwarsaPada} is null or ${links.kedaluwarsaPada} > now()) and (${links.batasKlik} is null or ${links.jumlahKlik} < ${links.batasKlik}))::int`,
    })
    .from(links)
    .groupBy(links.userId);

  const countMap = new Map(linkCounts.map((c) => [c.userId, c.aktif]));
  const now = Date.now();

  const items = allUsers
    .filter((u) => {
      if (tipe !== 'semua' && u.tipe !== tipe) return false;
      if (status !== 'semua' && u.status !== status) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        (u.nip && u.nip.includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.unitKerja && u.unitKerja.toLowerCase().includes(q))
      );
    })
    .map((u) => {
      const lockedByFail = Boolean(u.terkunciSampai && u.terkunciSampai.getTime() > now);
      const lockedByDefaultExpired = Boolean(
        u.wajibGantiPassword && u.defaultBerlakuSampai && u.defaultBerlakuSampai.getTime() < now
      );
      return {
        id: u.id,
        tipe: u.tipe,
        nama: u.nama,
        nip: u.nip,
        email: u.email,
        unitKerja: u.unitKerja,
        peran: u.peran,
        kuota: u.kuota,
        linkAktif: countMap.get(u.id) ?? 0,
        status: u.status,
        wajibGantiPassword: u.wajibGantiPassword,
        totpEnabled: u.totpEnabled,
        terkunci: lockedByFail || lockedByDefaultExpired,
        alasanTerkunci: lockedByFail
          ? '5x gagal login'
          : lockedByDefaultExpired
          ? 'Sandi awal lewat 14 hari'
          : null,
        dibuatPada: u.dibuatPada.toISOString(),
      };
    });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const defaultPass = await getDefaultPasswordPlaintext();
  if (!defaultPass) {
    return NextResponse.json(
      { error: 'Atur kata sandi default terlebih dahulu di menu Pengaturan sebelum membuat akun baru.' },
      { status: 400 }
    );
  }

  let body: {
    tipe?: 'perorangan' | 'unit';
    nama?: string;
    nip?: string;
    email?: string;
    unitKerja?: string;
    peran?: 'super_admin' | 'user';
    kuota?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const tipe = body.tipe;
  if (tipe !== 'perorangan' && tipe !== 'unit') {
    return NextResponse.json({ error: 'Tipe akun wajib perorangan atau unit.' }, { status: 400 });
  }

  const nama = String(body.nama || '').trim();
  if (!nama || nama.length > 150) {
    return NextResponse.json({ error: 'Nama wajib diisi (maksimal 150 karakter).' }, { status: 400 });
  }

  const nip = body.nip?.trim() || null;
  const email = body.email?.trim().toLowerCase() || null;

  if (tipe === 'perorangan' && (!nip || !/^\d{18}$/.test(nip))) {
    return NextResponse.json({ error: 'NIP wajib diisi tepat 18 digit angka untuk akun perorangan.' }, { status: 400 });
  }
  if (nip && !/^\d{18}$/.test(nip)) {
    return NextResponse.json({ error: 'NIP harus tepat 18 digit angka.' }, { status: 400 });
  }

  if (tipe === 'unit' && !email) {
    return NextResponse.json({ error: 'Alamat email wajib diisi untuk akun unit kerja.' }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json({ error: 'Format alamat email tidak valid.' }, { status: 400 });
  }

  if (nip) {
    const dupNip = await db.select({ id: users.id }).from(users).where(eq(users.nip, nip)).limit(1);
    if (dupNip.length > 0) {
      return NextResponse.json({ error: `NIP ${nip} sudah terdaftar di sistem.` }, { status: 409 });
    }
  }
  if (email) {
    const dupEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`LOWER(${users.email}) = ${email}`)
      .limit(1);
    if (dupEmail.length > 0) {
      return NextResponse.json({ error: `Email ${email} sudah terdaftar di sistem.` }, { status: 409 });
    }
  }

  const defaultQuotas = await getDefaultQuotas();
  const kuota =
    body.kuota && Number.isInteger(Number(body.kuota)) && Number(body.kuota) > 0
      ? Number(body.kuota)
      : tipe === 'unit'
      ? defaultQuotas.unit
      : defaultQuotas.perorangan;

  const peran = body.peran === 'super_admin' ? 'super_admin' : 'user';
  const passwordHash = await hashPassword(defaultPass);
  const validUntil = new Date(Date.now() + 14 * 24 * 3600 * 1000);

  const [created] = await db
    .insert(users)
    .values({
      tipe,
      nama,
      nip,
      email,
      unitKerja: body.unitKerja?.trim() || null,
      peran,
      kuota,
      status: 'aktif',
      passwordHash,
      wajibGantiPassword: true,
      defaultBerlakuSampai: validUntil,
    })
    .returning();

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: 'BUAT_AKUN',
    target: created.nip || created.email || created.id,
    detail: { nama: created.nama, tipe: created.tipe, peran: created.peran, kuota: created.kuota },
    ip: getClientIp(req),
  });

  return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
}
