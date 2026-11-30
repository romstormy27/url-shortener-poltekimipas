import { and, eq, gt } from 'drizzle-orm';
import { db, notifications, users } from '@/db';

export type NotificationKind =
  | 'akan_kedaluwarsa_7h'
  | 'akan_kedaluwarsa_1h'
  | 'kedaluwarsa'
  | 'batas_klik_tercapai'
  | 'kuota_90_persen'
  | 'link_diblokir'
  | 'link_berbahaya'
  | 'impor_selesai';

export async function createNotification(params: {
  userId: string;
  jenis: NotificationKind;
  pesan: string;
  linkId?: string | null;
}): Promise<void> {
  await db.insert(notifications).values({
    userId: params.userId,
    jenis: params.jenis,
    pesan: params.pesan,
    linkId: params.linkId ?? null,
  });
}

export async function notifyAllSuperAdmins(params: {
  jenis: NotificationKind;
  pesan: string;
  linkId?: string | null;
}): Promise<void> {
  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.peran, 'super_admin'), eq(users.status, 'aktif')));

  if (admins.length === 0) return;

  await db.insert(notifications).values(
    admins.map((a) => ({
      userId: a.id,
      jenis: params.jenis,
      pesan: params.pesan,
      linkId: params.linkId ?? null,
    }))
  );
}

export async function maybeNotifyQuota90Percent(
  userId: string,
  activeCount: number,
  quota: number
): Promise<void> {
  if (quota <= 0) return;
  const threshold = Math.ceil(quota * 0.9);
  if (activeCount < threshold) return;

  const oneDayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.jenis, 'kuota_90_persen'),
        gt(notifications.dibuat, oneDayAgo)
      )
    )
    .limit(1);

  if (recent.length > 0) return;

  await createNotification({
    userId,
    jenis: 'kuota_90_persen',
    pesan: `Kuota link aktif Anda telah terpakai ${activeCount} dari ${quota} (${Math.round(
      (activeCount / quota) * 100
    )}%). Nonaktifkan link lama jika kuota hampir penuh.`,
  });
}
