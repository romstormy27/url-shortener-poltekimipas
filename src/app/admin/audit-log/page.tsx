import React from 'react';
import type { Metadata } from 'next';
import { requirePageSuperAdmin } from '@/lib/auth';
import { AdminAuditClient } from '@/components/admin/AdminAuditClient';

export const metadata: Metadata = {
  title: 'Audit Log Sistem',
};

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  await requirePageSuperAdmin();
  return <AdminAuditClient />;
}
