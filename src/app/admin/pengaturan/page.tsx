import React from 'react';
import type { Metadata } from 'next';
import { requirePageSuperAdmin } from '@/lib/auth';
import { AdminSettingsClient } from '@/components/admin/AdminSettingsClient';

export const metadata: Metadata = {
  title: 'Pengaturan Sistem',
};

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  await requirePageSuperAdmin();
  return <AdminSettingsClient />;
}
