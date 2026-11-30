import { and, eq, gte, sql } from 'drizzle-orm';
import { db, notifications } from '@/db';
import { countUserActiveLinks } from './slug-service';
import type { SessionContext } from './auth';
import type { ShellUser } from '@/components/app/AppShell';

export async function getShellMetrics(ctx: SessionContext): Promise<{
  shellUser: ShellUser;
  activeLinksCount: number;
  unreadNotifications: number;
}> {
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000);

  const [activeLinksCount, unreadRows] = await Promise.all([
    countUserActiveLinks(ctx.user.id),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, ctx.user.id),
          eq(notifications.dibaca, false),
          gte(notifications.dibuat, ninetyDaysAgo)
        )
      ),
  ]);

  return {
    shellUser: {
      id: ctx.user.id,
      nama: ctx.user.nama,
      tipe: ctx.user.tipe,
      nip: ctx.user.nip,
      email: ctx.user.email,
      unitKerja: ctx.user.unitKerja,
      peran: ctx.user.peran,
      kuota: ctx.user.kuota,
    },
    activeLinksCount,
    unreadNotifications: unreadRows[0]?.count ?? 0,
  };
}
