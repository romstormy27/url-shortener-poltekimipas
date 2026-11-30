import { and, eq, gt, isNull, lte, lt } from 'drizzle-orm';
import { db, auditLogs, clicksMonthly, links, notifications, pool, slugs } from '../src/db';
import { flushClickQueueBatch } from '../src/lib/click-processor';
import { invalidateLinkCache, redis } from '../src/lib/redis';
import { checkGoogleSafeBrowsing } from '../src/lib/url-safety';
import { createNotification, notifyAllSuperAdmins } from '../src/lib/notifications';
import { recordAuditLog } from '../src/lib/audit';
import { formatWibDateTime } from '../src/lib/time';
import { ensurePartitions } from './migrate';

async function checkExpiringAndExpiredLinks(): Promise<void> {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
  const in1Day = new Date(now.getTime() + 24 * 3600 * 1000);

  const candidates = await db
    .select()
    .from(links)
    .where(and(isNull(links.dihapusPada), eq(links.status, 'aktif')));

  for (const link of candidates) {
    if (!link.kedaluwarsaPada) continue;
    const [primary] = await db
      .select()
      .from(slugs)
      .where(and(eq(slugs.linkId, link.id), eq(slugs.jenis, 'utama')))
      .limit(1);
    const slugLabel = primary?.slug || link.id;

    if (link.kedaluwarsaPada.getTime() <= now.getTime() && !link.notifikasiKedaluwarsaTerkirim) {
      await createNotification({
        userId: link.userId,
        jenis: 'kedaluwarsa',
        linkId: link.id,
        pesan: `Tautan /${slugLabel} telah melewati tanggal kedaluwarsa (${formatWibDateTime(
          link.kedaluwarsaPada
        )}).`,
      });
      await db
        .update(links)
        .set({ notifikasiKedaluwarsaTerkirim: true })
        .where(eq(links.id, link.id));
      continue;
    }

    if (
      link.kedaluwarsaPada.getTime() > now.getTime() &&
      link.kedaluwarsaPada.getTime() <= in1Day.getTime() &&
      !link.notifikasi1hTerkirim
    ) {
      await createNotification({
        userId: link.userId,
        jenis: 'akan_kedaluwarsa_1h',
        linkId: link.id,
        pesan: `Pengingat 1 hari: tautan /${slugLabel} akan kedaluwarsa pada ${formatWibDateTime(
          link.kedaluwarsaPada
        )}.`,
      });
      await db
        .update(links)
        .set({ notifikasi1hTerkirim: true, notifikasi7hTerkirim: true })
        .where(eq(links.id, link.id));
      continue;
    }

    if (
      link.kedaluwarsaPada.getTime() > in1Day.getTime() &&
      link.kedaluwarsaPada.getTime() <= in7Days.getTime() &&
      !link.notifikasi7hTerkirim
    ) {
      await createNotification({
        userId: link.userId,
        jenis: 'akan_kedaluwarsa_7h',
        linkId: link.id,
        pesan: `Pengingat 7 hari: tautan /${slugLabel} akan kedaluwarsa pada ${formatWibDateTime(
          link.kedaluwarsaPada
        )}.`,
      });
      await db
        .update(links)
        .set({ notifikasi7hTerkirim: true })
        .where(eq(links.id, link.id));
    }
  }
}

async function runSafeBrowsingChecks(mode: 'pending_15m' | 'daily_sweep'): Promise<void> {
  const now = new Date();
  const targets =
    mode === 'pending_15m'
      ? await db
          .select()
          .from(links)
          .where(
            and(
              isNull(links.dihapusPada),
              eq(links.status, 'aktif'),
              eq(links.safeBrowsingStatus, 'pending_recheck'),
              lte(links.recheckPada, now)
            )
          )
          .limit(50)
      : await db
          .select()
          .from(links)
          .where(and(isNull(links.dihapusPada), eq(links.status, 'aktif')))
          .limit(300);

  for (const item of targets) {
    const verdict = await checkGoogleSafeBrowsing(item.urlTujuan);
    if (verdict === 'berbahaya') {
      const linkSlugs = await db.select().from(slugs).where(eq(slugs.linkId, item.id));
      const primary = linkSlugs.find((s) => s.jenis === 'utama')?.slug || item.id;
      const reason = 'Terdeteksi berbahaya pada pemeriksaan otomatis Google Safe Browsing.';

      await db
        .update(links)
        .set({
          status: 'diblokir',
          safeBrowsingStatus: 'berbahaya',
          diblokirAlasan: reason,
          recheckPada: null,
          diubah: new Date(),
        })
        .where(eq(links.id, item.id));

      await invalidateLinkCache(
        linkSlugs.map((s) => s.slug),
        item.id
      );

      await recordAuditLog({
        aksi: 'BLOKIR_OTOMATIS_SAFE_BROWSING',
        target: `/${primary}`,
        detail: { linkId: item.id, urlTujuan: item.urlTujuan },
        ip: 'worker',
      });

      await createNotification({
        userId: item.userId,
        jenis: 'link_berbahaya',
        linkId: item.id,
        pesan: `Tautan /${primary} dinonaktifkan otomatis karena URL tujuan terdeteksi berbahaya pada pemeriksaan berkala.`,
      });

      await notifyAllSuperAdmins({
        jenis: 'link_berbahaya',
        linkId: item.id,
        pesan: `Peringatan keamanan: tautan /${primary} diblokir otomatis oleh pemeriksaan Safe Browsing.`,
      });
    } else if (verdict === 'aman') {
      await db
        .update(links)
        .set({ safeBrowsingStatus: 'aman', recheckPada: null })
        .where(eq(links.id, item.id));
    } else if (mode === 'pending_15m') {
      // Reschedule another 15m check when API key is unset or temporarily offline.
      await db
        .update(links)
        .set({ recheckPada: new Date(Date.now() + 15 * 60 * 1000) })
        .where(eq(links.id, item.id));
    }
  }
}

// Summarizes raw click rows older than 24 months into clicks_monthly and prunes old notifications & audit logs (STAT-04).
async function runRetentionAndMonthlyRollup(): Promise<void> {
  const twoYearsAgo = new Date();
  twoYearsAgo.setUTCMonth(twoYearsAgo.getUTCMonth() - 24);
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const aggRes = await client.query<{
      link_id: string;
      bulan: string;
      total_klik: number;
      pengunjung_unik: number;
    }>(
      `SELECT
         link_id,
         to_char(waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS bulan,
         count(*)::int AS total_klik,
         count(distinct hash_pengunjung)::int AS pengunjung_unik
       FROM clicks
       WHERE waktu < $1
       GROUP BY link_id, to_char(waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')`,
      [twoYearsAgo]
    );

    for (const row of aggRes.rows) {
      await db
        .insert(clicksMonthly)
        .values({
          linkId: row.link_id,
          bulan: row.bulan,
          totalKlik: row.total_klik,
          pengunjungUnik: row.pengunjung_unik,
        })
        .onConflictDoUpdate({
          target: [clicksMonthly.linkId, clicksMonthly.bulan],
          set: {
            totalKlik: row.total_klik,
            pengunjungUnik: row.pengunjung_unik,
          },
        });
    }

    if (aggRes.rows.length > 0) {
      await client.query('DELETE FROM clicks WHERE waktu < $1', [twoYearsAgo]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Rollup bulanan gagal:', err);
  } finally {
    client.release();
  }

  await db.delete(notifications).where(lt(notifications.dibuat, ninetyDaysAgo));
  await db.delete(auditLogs).where(lt(auditLogs.waktu, twoYearsAgo));
  await ensurePartitions(6, 25);
}

export async function runWorkerOnce(): Promise<void> {
  await redis.set('worker:heartbeat', formatWibDateTime(new Date()), 'EX', 120);
  await flushClickQueueBatch(250);
  await checkExpiringAndExpiredLinks();
  await runSafeBrowsingChecks('pending_15m');
}

async function startDaemon() {
  console.log('Worker URL Shortener Poltekimipas aktif.');
  let ticks = 0;

  while (true) {
    try {
      await redis.set('worker:heartbeat', formatWibDateTime(new Date()), 'EX', 120);
      await flushClickQueueBatch(250);

      // Every ~60 seconds: check expiring links & 15-minute Safe Browsing queue
      if (ticks % 30 === 0) {
        await checkExpiringAndExpiredLinks();
        await runSafeBrowsingChecks('pending_15m');
      }

      // Every ~24 hours: daily Safe Browsing sweep + 2-year monthly rollup & retention
      if (ticks % 43200 === 0) {
        await runSafeBrowsingChecks('daily_sweep');
        await runRetentionAndMonthlyRollup();
      }
    } catch (err) {
      console.error('Siklus worker mengalami galat:', err);
    }

    ticks += 1;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

if (require.main === module) {
  if (process.argv.includes('--once')) {
    runWorkerOnce()
      .then(() => process.exit(0))
      .catch((e) => {
        console.error(e);
        process.exit(1);
      });
  } else {
    startDaemon();
  }
}
