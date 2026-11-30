import { sql, eq } from 'drizzle-orm';
import { db, clicks, links } from '@/db';
import { dequeueClickBatch } from './redis';
import { createNotification } from './notifications';

export async function flushClickQueueBatch(maxItems = 250): Promise<number> {
  const batch = await dequeueClickBatch(maxItems);
  if (batch.length === 0) return 0;

  await db.insert(clicks).values(
    batch.map((ev) => ({
      linkId: ev.linkId,
      waktu: new Date(ev.waktuIso),
      hashPengunjung: ev.hashPengunjung,
      negara: ev.negara,
      perangkat: ev.perangkat,
      browser: ev.browser,
      os: ev.os,
      referrerDomain: ev.referrerDomain,
    }))
  );

  // Aggregate increments per linkId to minimize UPDATE queries.
  const countsByLink = new Map<string, number>();
  for (const ev of batch) {
    countsByLink.set(ev.linkId, (countsByLink.get(ev.linkId) || 0) + 1);
  }

  for (const [linkId, delta] of countsByLink.entries()) {
    await db
      .update(links)
      .set({
        jumlahKlik: sql`${links.jumlahKlik} + ${delta}`,
      })
      .where(eq(links.id, linkId));
  }

  for (const ev of batch) {
    if (ev.reachedClickCap) {
      await createNotification({
        userId: ev.userId,
        jenis: 'batas_klik_tercapai',
        linkId: ev.linkId,
        pesan: `Tautan /${ev.slug}${ev.judul ? ` (${ev.judul})` : ''} telah mencapai batas maksimum klik yang ditentukan.`,
      });
    }
  }

  return batch.length;
}
