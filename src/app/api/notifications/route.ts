import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db, notifications } from '@/db';
import { getOnboardingRedirectPath, getSessionContext } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/request-ip';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000);
  const items = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, ctx.user.id), gte(notifications.dibuat, ninetyDaysAgo)))
    .orderBy(desc(notifications.dibuat))
    .limit(100);

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, ctx.user.id),
        eq(notifications.dibaca, false),
        gte(notifications.dibuat, ninetyDaysAgo)
      )
    );

  return NextResponse.json({
    items,
    belumDibaca: unreadRow?.count ?? 0,
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const ctx = await getSessionContext();
  if (!ctx || getOnboardingRedirectPath(ctx)) {
    return NextResponse.json({ error: 'Sesi tidak valid.' }, { status: 401 });
  }

  let body: { id?: string; semua?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format data tidak valid.' }, { status: 400 });
  }

  if (body.semua) {
    await db
      .update(notifications)
      .set({ dibaca: true })
      .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.dibaca, false)));
    return NextResponse.json({ ok: true });
  }

  if (body.id) {
    await db
      .update(notifications)
      .set({ dibaca: true })
      .where(and(eq(notifications.id, body.id), eq(notifications.userId, ctx.user.id)));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Parameter tidak lengkap.' }, { status: 400 });
}
