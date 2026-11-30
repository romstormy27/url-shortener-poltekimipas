import { NextRequest, NextResponse } from 'next/server';
import { and, eq, ne, sql } from 'drizzle-orm';
import { db, sessions, users } from '@/db';
import {
  getDefaultPasswordPlaintext,
  getOnboardingRedirectPath,
  getSessionContext,
  hashPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const [targetUser] = await db.select().from(users).where(eq(users.id, params.id)).limit(1);
  if (!targetUser) {
    return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
  }

  let body: {
    action?: 'edit' | 'reset_password' | 'unlock' | 'toggle_status';
    nama?: string;
    nip?: string | null;
    email?: string | null;
    unitKerja?: string | null;
    kuota?: number;
    peran?: 'super_admin' | 'user';
    status?: 'aktif' | 'nonaktif';
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const ip = getClientIp(req);
  const now = new Date();

  if (body.action === 'reset_password') {
    const defaultPass = await getDefaultPasswordPlaintext();
    if (!defaultPass) {
      return NextResponse.json(
        { error: 'Atur kata sandi default terlebih dahulu di menu Pengaturan.' },
        { status: 400 }
      );
    }
    const newHash = await hashPassword(defaultPass);
    const validUntil = new Date(now.getTime() + 14 * 24 * 3600 * 1000);

    await db
      .update(users)
      .set({
        passwordHash: newHash,
        wajibGantiPassword: true,
        defaultBerlakuSampai: validUntil,
        gagalLogin: 0,
        gagalLoginAwal: null,
        terkunciSampai: null,
        diubahPada: now,
      })
      .where(eq(users.id, targetUser.id));

    await db.delete(sessions).where(eq(sessions.userId, targetUser.id));

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'RESET_PASSWORD_AKUN',
      target: targetUser.nip || targetUser.email || targetUser.id,
      detail: { nama: targetUser.nama, berlakuSampai: validUntil.toISOString() },
      ip,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'unlock') {
    const extendDefault =
      targetUser.wajibGantiPassword &&
      targetUser.defaultBerlakuSampai &&
      targetUser.defaultBerlakuSampai.getTime() < now.getTime()
        ? new Date(now.getTime() + 14 * 24 * 3600 * 1000)
        : targetUser.defaultBerlakuSampai;

    await db
      .update(users)
      .set({
        gagalLogin: 0,
        gagalLoginAwal: null,
        terkunciSampai: null,
        defaultBerlakuSampai: extendDefault,
        diubahPada: now,
      })
      .where(eq(users.id, targetUser.id));

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'BUKA_KUNCI_AKUN',
      target: targetUser.nip || targetUser.email || targetUser.id,
      detail: { nama: targetUser.nama },
      ip,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'toggle_status') {
    if (targetUser.id === ctx.user.id) {
      return NextResponse.json(
        { error: 'Anda tidak dapat menonaktifkan akun Super Admin yang sedang Anda gunakan sendiri.' },
        { status: 400 }
      );
    }
    const nextStatus = targetUser.status === 'aktif' ? 'nonaktif' : 'aktif';
    await db
      .update(users)
      .set({ status: nextStatus, diubahPada: now })
      .where(eq(users.id, targetUser.id));

    if (nextStatus === 'nonaktif') {
      await db.delete(sessions).where(eq(sessions.userId, targetUser.id));
    }

    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: nextStatus === 'nonaktif' ? 'NONAKTIFKAN_AKUN' : 'AKTIFKAN_AKUN',
      target: targetUser.nip || targetUser.email || targetUser.id,
      detail: { nama: targetUser.nama, statusBaru: nextStatus },
      ip,
    });

    return NextResponse.json({ ok: true, status: nextStatus });
  }

  // Edit account fields & custom quota
  const nextNama = body.nama !== undefined ? body.nama.trim() : targetUser.nama;
  if (!nextNama || nextNama.length > 150) {
    return NextResponse.json({ error: 'Nama wajib diisi (maksimal 150 karakter).' }, { status: 400 });
  }

  const nextNip =
    body.nip !== undefined ? (body.nip?.trim() ? body.nip.trim() : null) : targetUser.nip;
  const nextEmail =
    body.email !== undefined
      ? body.email?.trim()
        ? body.email.trim().toLowerCase()
        : null
      : targetUser.email;

  if (targetUser.tipe === 'perorangan' && (!nextNip || !/^\d{18}$/.test(nextNip))) {
    return NextResponse.json({ error: 'NIP wajib tepat 18 digit angka untuk akun perorangan.' }, { status: 400 });
  }
  if (nextNip && !/^\d{18}$/.test(nextNip)) {
    return NextResponse.json({ error: 'NIP harus tepat 18 digit angka.' }, { status: 400 });
  }
  if (targetUser.tipe === 'unit' && !nextEmail) {
    return NextResponse.json({ error: 'Email wajib diisi untuk akun unit kerja.' }, { status: 400 });
  }
  if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(nextEmail)) {
    return NextResponse.json({ error: 'Format alamat email tidak valid.' }, { status: 400 });
  }

  if (nextNip) {
    const dupNip = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.nip, nextNip), ne(users.id, targetUser.id)))
      .limit(1);
    if (dupNip.length > 0) {
      return NextResponse.json({ error: `NIP ${nextNip} sudah dipakai akun lain.` }, { status: 409 });
    }
  }
  if (nextEmail) {
    const dupEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`LOWER(${users.email}) = ${nextEmail}`, ne(users.id, targetUser.id)))
      .limit(1);
    if (dupEmail.length > 0) {
      return NextResponse.json({ error: `Email ${nextEmail} sudah dipakai akun lain.` }, { status: 409 });
    }
  }

  const nextKuota =
    body.kuota !== undefined ? Number(body.kuota) : targetUser.kuota;
  if (!Number.isInteger(nextKuota) || nextKuota < 1 || nextKuota > 100000) {
    return NextResponse.json({ error: 'Kuota harus berupa angka bulat positif.' }, { status: 400 });
  }

  const nextPeran =
    body.peran && (body.peran === 'super_admin' || body.peran === 'user')
      ? body.peran
      : targetUser.peran;

  await db
    .update(users)
    .set({
      nama: nextNama,
      nip: nextNip,
      email: nextEmail,
      unitKerja: body.unitKerja !== undefined ? body.unitKerja?.trim() || null : targetUser.unitKerja,
      kuota: nextKuota,
      peran: nextPeran,
      diubahPada: now,
    })
    .where(eq(users.id, targetUser.id));

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: 'UBAH_DATA_AKUN',
    target: nextNip || nextEmail || targetUser.id,
    detail: { nama: nextNama, kuota: nextKuota, peran: nextPeran },
    ip,
  });

  return NextResponse.json({ ok: true });
}
