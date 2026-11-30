import React from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { db, links, slugs } from '@/db';
import { requirePageUser } from '@/lib/auth';
import { computeEffectiveLinkState } from '@/lib/slug-service';
import { buildShortUrl } from '@/lib/qr';
import { flushClickQueueBatch } from '@/lib/click-processor';
import { LinkDetailClient } from '@/components/links/LinkDetailClient';

export const metadata: Metadata = {
  title: 'Detail Statistik & QR Tautan',
};

export const dynamic = 'force-dynamic';

export default async function LinkDetailPage({ params }: { params: { id: string } }) {
  const ctx = await requirePageUser();
  await flushClickQueueBatch(200).catch(() => {});

  const [linkRow] = await db
    .select()
    .from(links)
    .where(and(eq(links.id, params.id), isNull(links.dihapusPada)))
    .limit(1);

  if (!linkRow) {
    notFound();
  }
  if (linkRow.userId !== ctx.user.id && ctx.user.peran !== 'super_admin') {
    redirect('/dashboard/link');
  }

  const allSlugs = await db.select().from(slugs).where(eq(slugs.linkId, linkRow.id));
  const utama = allSlugs.find((s) => s.jenis === 'utama')?.slug || '';
  const aliases = allSlugs.filter((s) => s.jenis === 'alias').map((s) => s.slug);

  return (
    <LinkDetailClient
      link={{
        id: linkRow.id,
        slugUtama: utama,
        aliases,
        shortUrl: buildShortUrl(utama),
        urlTujuan: linkRow.urlTujuan,
        judul: linkRow.judul,
        statusEfektif: computeEffectiveLinkState(linkRow),
        kedaluwarsaPada: linkRow.kedaluwarsaPada ? linkRow.kedaluwarsaPada.toISOString() : null,
        batasKlik: linkRow.batasKlik,
        jumlahKlik: linkRow.jumlahKlik,
        diblokirAlasan: linkRow.diblokirAlasan,
        dibuat: linkRow.dibuat.toISOString(),
      }}
    />
  );
}
