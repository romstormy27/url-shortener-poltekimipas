import React from 'react';
import type { Metadata } from 'next';
import { requirePageSuperAdmin } from '@/lib/auth';
import { AdminLinksClient } from '@/components/admin/AdminLinksClient';

export const metadata: Metadata = {
  title: 'Semua Tautan Kampus',
};

export const dynamic = 'force-dynamic';

export default async function AdminLinksPage() {
  await requirePageSuperAdmin();
  return <AdminLinksClient />;
}
