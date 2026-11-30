import { NextRequest, NextResponse } from 'next/server';
import { destroyCurrentSession, getSessionContext } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { getClientIp, verifyCsrfOrigin } from '@/lib/request-ip';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  const ip = getClientIp(req);

  if (ctx) {
    await recordAuditLog({
      aktorId: ctx.user.id,
      aksi: 'LOGOUT',
      target: ctx.user.nip || ctx.user.email || ctx.user.id,
      ip,
    });
  }

  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
}
