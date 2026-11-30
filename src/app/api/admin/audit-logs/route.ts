import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db, auditLogs, users } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx) || ctx.user.peran !== 'super_admin') {
    return NextResponse.json({ error: 'Akses khusus Super Admin.' }, { status: 403 });
  }

  const aksiFilter = req.nextUrl.searchParams.get('aksi') || 'semua';
  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
  const fromParam = req.nextUrl.searchParams.get('from');
  const toParam = req.nextUrl.searchParams.get('to');

  const conditions = [];
  if (aksiFilter !== 'semua') {
    conditions.push(eq(auditLogs.aksi, aksiFilter));
  }
  if (fromParam) {
    const start = new Date(`${fromParam}T00:00:00+07:00`);
    if (!Number.isNaN(start.getTime())) conditions.push(gte(auditLogs.waktu, start));
  }
  if (toParam) {
    const end = new Date(`${toParam}T23:59:59.999+07:00`);
    if (!Number.isNaN(end.getTime())) conditions.push(lte(auditLogs.waktu, end));
  }

  const rows = await db
    .select({
      log: auditLogs,
      aktor: {
        nama: users.nama,
        email: users.email,
        nip: users.nip,
      },
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.aktorId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.waktu))
    .limit(250);

  const items = rows
    .map(({ log, aktor }) => ({
      id: log.id,
      aksi: log.aksi,
      target: log.target,
      detail: log.detail,
      ip: log.ip,
      waktu: log.waktu.toISOString(),
      aktorNama: aktor?.nama || 'Sistem / Pengunjung',
      aktorIdentitas: aktor?.email || aktor?.nip || null,
    }))
    .filter((item) => {
      if (!q) return true;
      return (
        item.aksi.toLowerCase().includes(q) ||
        (item.target && item.target.toLowerCase().includes(q)) ||
        item.aktorNama.toLowerCase().includes(q) ||
        (item.ip && item.ip.includes(q))
      );
    });

  return NextResponse.json({ items });
}
