import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, sessions, users } from '@/db';
import {
  generateTotpEnrollment,
  getSessionContext,
  prepareBackupCodes,
  verifyTotpCode,
} from '@/lib/auth';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }
  if (ctx.user.wajibGantiPassword) {
    return NextResponse.json({ error: 'Ganti kata sandi awal terlebih dahulu.' }, { status: 403 });
  }
  if (ctx.user.totpEnabled) {
    return NextResponse.json({ error: '2FA sudah aktif pada akun ini.' }, { status: 400 });
  }

  const enrollment = await generateTotpEnrollment(ctx.user);
  await db
    .update(users)
    .set({
      totpSecretEnc: encryptSecret(enrollment.secretBase32),
      diubahPada: new Date(),
    })
    .where(eq(users.id, ctx.user.id));

  return NextResponse.json({
    qrDataUrl: enrollment.qrDataUrl,
    secretBase32: enrollment.secretBase32,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }
  if (ctx.user.totpEnabled) {
    return NextResponse.json({ error: '2FA sudah diaktifkan.' }, { status: 400 });
  }
  if (!ctx.user.totpSecretEnc) {
    return NextResponse.json({ error: 'Muat ulang kode QR 2FA terlebih dahulu.' }, { status: 400 });
  }

  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const secretBase32 = decryptSecret(ctx.user.totpSecretEnc);
  const valid = verifyTotpCode(secretBase32, String(body.code || ''));
  if (!valid) {
    return NextResponse.json(
      { error: 'Kode 6 digit dari aplikasi authenticator tidak sesuai atau sudah berganti.' },
      { status: 400 }
    );
  }

  const { plainCodes, hashedCodes } = prepareBackupCodes();

  await db
    .update(users)
    .set({
      totpEnabled: true,
      backupCodesHashes: hashedCodes,
      diubahPada: new Date(),
    })
    .where(eq(users.id, ctx.user.id));

  await db
    .update(sessions)
    .set({ tahap2faSelesai: true })
    .where(eq(sessions.id, ctx.session.id));

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: 'AKTIFKAN_2FA_SUPER_ADMIN',
    target: ctx.user.email || ctx.user.nip || ctx.user.id,
    ip: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    backupCodes: plainCodes,
  });
}
