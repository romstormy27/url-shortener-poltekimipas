import React from 'react';
import type { Metadata } from 'next';
import { requirePageUser } from '@/lib/auth';
import { countUserActiveLinks } from '@/lib/slug-service';
import { CreateEditLinkForm } from '@/components/links/CreateEditLinkForm';

export const metadata: Metadata = {
  title: 'Buat Tautan Pendek Baru',
};

export const dynamic = 'force-dynamic';

export default async function BuatLinkPage() {
  const ctx = await requirePageUser();
  const activeCount = await countUserActiveLinks(ctx.user.id);

  return (
    <CreateEditLinkForm
      mode="create"
      quotaFull={activeCount >= ctx.user.kuota}
      quotaText={`Kuota aktif terpakai: ${activeCount} dari ${ctx.user.kuota}.`}
    />
  );
}
