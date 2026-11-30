import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, sessions } from '@/db';
import {
  getSessionContext,
  verifyAndConsumeBackupCode,
  verifyTotpCode,
} from '@/lib/auth';
import { decryptSecret } from '@/lib/crypto';
import { checkRateLimit } from '@/lib/redis';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkRateLimit(`2fa:${ip}`, 10, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan kode 2FA. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
      { status: 429 }
    );
  }

  const ctx = await getSessionContext();
  if (!ctx || ctx.user.peran !== 'super_admin' || !ctx.user.totpEnabled || !ctx.user.totpSecretEnc) {
    return NextResponse.json({ error: 'Sesi verifikasi 2FA tidak ditemukan. Silakan masuk ulang.' }, { status: 401 });
  }

  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const rawCode = String(body.code || '').trim();
  if (!rawCode) {
    return NextResponse.json({ error: 'Masukkan kode 6 digit authenticator atau kode cadangan.' }, { status: 400 });
  }

  const secretBase32 = decryptSecret(ctx.user.totpSecretEnc);
  let verified = verifyTotpCode(secretBase32, rawCode);
  let usedBackup = false;

  if (!verified) {
    verified = await verifyAndConsumeBackupCode(ctx.user, rawCode);
    usedBackup = verified;
  }

  if (!verified) {
    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'LOGIN_2FA_GAGAL',
      target: ctx.user.email || ctx.user.nip || ctx.user.id,
      ip,
    });
    return NextResponse.json(
      { error: 'Kode verifikasi 2FA atau kode cadangan tidak valid.' },
      { status: 401 }
    );
  }

  await db
    .update(sessions)
    .set({ tahap2faSelesai: true, lastActiveAt: new Date() })
    .where(eq(sessions.id, ctx.session.id));

  await recordAuditLog({
    aktorId: ctx.user.id,
    aksi: 'LOGIN_BERHASIL',
    target: ctx.user.email || ctx.user.nip || ctx.user.id,
    detail: { metode2fa: usedBackup ? 'kode_cadangan' : 'totp' },
    ip,
  });

  return NextResponse.json({
    ok: true,
    nextPath: ctx.user.wajibGantiPassword ? '/akun/ganti-password-awal' : '/dashboard',
  });
}
