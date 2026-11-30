import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, users } from '@/db';
import {
  getSessionContext,
  hashPassword,
  validateNewPassword,
  verifyPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' }, { status: 401 });
  }

  if (ctx.user.peran === 'super_admin' && ctx.user.totpEnabled && !ctx.session.tahap2faSelesai) {
    return NextResponse.json({ error: 'Selesaikan verifikasi 2FA terlebih dahulu.' }, { status: 403 });
  }

  let body: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const { currentPassword, newPassword, confirmPassword } = body;
  if (!newPassword || typeof newPassword !== 'string') {
    return NextResponse.json({ error: 'Kata sandi baru wajib diisi.' }, { status: 400 });
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json({ error: 'Konfirmasi kata sandi baru tidak cocok.' }, { status: 400 });
  }

  // On voluntary profile password change (not forced first login), require current password verification.
  if (!ctx.user.wajibGantiPassword) {
    if (!currentPassword) {
      return NextResponse.json({ error: 'Kata sandi saat ini wajib diisi.' }, { status: 400 });
    }
    const currentOk = await verifyPassword(ctx.user.passwordHash, currentPassword);
    if (!currentOk) {
      return NextResponse.json({ error: 'Kata sandi saat ini tidak sesuai.' }, { status: 400 });
    }
  }

  const check = await validateNewPassword(newPassword, ctx.user.passwordHash);
  if (!check.valid) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const newHash = await hashPassword(newPassword);
  await db
    .update(users)
    .set({
      passwordHash: newHash,
      wajibGantiPassword: false,
      defaultBerlakuSampai: null,
      diubahPada: new Date(),
    })
    .where(eq(users.id, ctx.user.id));

  const ip = getClientIp(req);
  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: ctx.user.wajibGantiPassword ? 'GANTI_PASSWORD_AWAL' : 'GANTI_PASSWORD_PROFIL',
    target: ctx.user.nip || ctx.user.email || ctx.user.id,
    ip,
  });

  const needs2faSetup = ctx.user.peran === 'super_admin' && !ctx.user.totpEnabled;
  return NextResponse.json({
    ok: true,
    nextPath: needs2faSetup ? '/akun/atur-2fa' : '/dashboard',
  });
}
