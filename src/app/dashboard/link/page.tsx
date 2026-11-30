import React from 'react';
import type { Metadata } from 'next';
import { requirePageUser } from '@/lib/auth';
import { countUserActiveLinks } from '@/lib/slug-service';
import { UserLinksClient } from '@/components/links/UserLinksClient';

export const metadata: Metadata = {
  title: 'Daftar Tautan Saya',
};

export const dynamic = 'force-dynamic';

export default async function UserLinksPage() {
  const ctx = await requirePageUser();
  const activeCount = await countUserActiveLinks(ctx.user.id);

  return (
    <UserLinksClient
      initialQuotaUsed={activeCount}
      quotaLimit={ctx.user.kuota}
    />
  );
}
