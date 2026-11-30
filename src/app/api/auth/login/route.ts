import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateLoginAttempt,
  verifyTurnstileToken,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan lintas domain tidak diizinkan.' }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rl = await checkRateLimit(`login:${ip}`, 10, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan masuk dari alamat IP Anda. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: { identifier?: string; password?: string; turnstileToken?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  const turnstileOk = await verifyTurnstileToken(body.turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: 'Verifikasi keamanan Cloudflare Turnstile gagal. Muat ulang halaman lalu coba kembali.' },
      { status: 400 }
    );
  }

  if (!body.password || typeof body.password !== 'string') {
    return NextResponse.json({ error: 'Kata sandi wajib diisi.' }, { status: 400 });
  }

  const result = await authenticateLoginAttempt({
    identifier: String(body.identifier || ''),
    password: body.password,
    ip,
    userAgent: req.headers.get('user-agent') || 'unknown',
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    nextStep: result.nextStep,
    peran: result.peran,
  });
}
