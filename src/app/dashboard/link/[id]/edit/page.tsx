import React from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { db, links, slugs } from '@/db';
import { requirePageUser } from '@/lib/auth';
import { toWibDatetimeLocalValue } from '@/lib/time';
import { CreateEditLinkForm } from '@/components/links/CreateEditLinkForm';

export const metadata: Metadata = {
  title: 'Edit Tautan Pendek',
};

export const dynamic = 'force-dynamic';

export default async function EditLinkPage({ params }: { params: { id: string } }) {
  const ctx = await requirePageUser();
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
    <CreateEditLinkForm
      mode="edit"
      initialData={{
        id: linkRow.id,
        urlTujuan: linkRow.urlTujuan,
        slugUtama: utama,
        aliases,
        judul: linkRow.judul || '',
        kedaluwarsaLocal: toWibDatetimeLocalValue(linkRow.kedaluwarsaPada),
        batasKlik: linkRow.batasKlik ? String(linkRow.batasKlik) : '',
        statusDb: linkRow.status,
      }}
    />
  );
}
