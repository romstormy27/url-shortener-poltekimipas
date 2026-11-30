import React from 'react';
import type { Metadata } from 'next';
import { getDefaultQuotas, requirePageSuperAdmin } from '@/lib/auth';
import { AdminUsersClient } from '@/components/admin/AdminUsersClient';

export const metadata: Metadata = {
  title: 'Kelola Akun Pengguna',
};

export const dynamic = 'force-dynamic';

export default async function AdminAkunPage() {
  await requirePageSuperAdmin();
  const quotas = await getDefaultQuotas();

  return (
    <AdminUsersClient
      defaultKuotaPerorangan={quotas.perorangan}
      defaultKuotaUnit={quotas.unit}
    />
  );
}
